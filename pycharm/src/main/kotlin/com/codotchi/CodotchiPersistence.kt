package com.codotchi

import com.google.gson.Gson
import com.google.gson.JsonSyntaxException
import com.codotchi.engine.*
import com.intellij.openapi.components.*
import org.jdom.Element
import java.io.File
import java.nio.file.Path
import java.security.MessageDigest

/**
 * CodotchiPersistence — app-level persistent state stored in `codotchi.xml`.
 *
 * Uses IntelliJ's PersistentStateComponent with a raw JDOM Element so that
 * unknown/future attributes survive round-trips without breaking.
 *
 * JSON serialisation of PetState is handled by Gson (bundled with IntelliJ).
 *
 * Per-IDE state file: every save also writes to a JSON file on disk at
 *   Windows : %APPDATA%\codotchi\pycharm\state.json
 *   macOS   : ~/.config/codotchi/pycharm/state.json
 *   Linux   : ~/.config/codotchi/pycharm/state.json
 *
 * PyCharm only reads and writes its own file. VS Code uses a separate path.
 * OpenCode reads both files independently and can display both pets.
 */
@State(
    name = "CodotchiPersistence",
    storages = [Storage("codotchi.xml")]
)
@Service(Service.Level.APP)
class CodotchiPersistence : PersistentStateComponent<Element> {

    private val gson = Gson()

    /** Raw JSON string of the last saved PetState, or null if none. */
    var petStateJson: String? = null

    /**
     * Integrity seal over [petStateJson] (see Integrity.kt), or null for saves
     * written before seals existed (those load as "unverified").
     */
    var petStateSeal: String? = null

    /** Epoch-millis timestamp of the last save (used for offline decay). */
    var lastSaveTimestamp: Long = 0L

    /**
     * Epoch-millis timestamp of the last tick in which the pet was in deep idle.
     * Persisted so the DEEP_IDLE_REENTRY_GRACE_MS grace period (BUGFIX-097) also
     * applies after a crash or force-quit restart.
     */
    var lastDeepIdleTickMs: Long = 0L

    /** Meals given in the current wake cycle (persisted across restarts). */
    var mealsGivenThisCycle: Int = 0

    /** Raw JSON string of the all-time high score, or null if none. */
    var highScoreJson: String? = null

    /**
     * Base path of the currently open project. Set by [CodotchiPlugin] on startup
     * and when the active project changes. Used to determine the active state file
     * path when [CodotchiSettings.perWorkspacePet] is enabled.
     */
    var currentProjectBasePath: String? = null

    /** Test hook: when set, used instead of the real state file path. */
    internal var stateFileOverride: File? = null

    // ── PersistentStateComponent ───────────────────────────────────────────

    override fun getState(): Element {
        val el = Element("CodotchiPersistence")
        petStateJson?.let { el.setAttribute("petStateJson", it) }
        petStateSeal?.let { el.setAttribute("petStateSeal", it) }
        el.setAttribute("lastSaveTimestamp", lastSaveTimestamp.toString())
        el.setAttribute("lastDeepIdleTickMs", lastDeepIdleTickMs.toString())
        el.setAttribute("mealsGivenThisCycle", mealsGivenThisCycle.toString())
        highScoreJson?.let { el.setAttribute("highScoreJsonV2", it) } // v2: ageDays now driven by dayTimer
        return el
    }

    override fun loadState(state: Element) {
        petStateJson        = state.getAttributeValue("petStateJson")
        petStateSeal        = state.getAttributeValue("petStateSeal")
        lastSaveTimestamp   = state.getAttributeValue("lastSaveTimestamp")?.toLongOrNull()  ?: 0L
        lastDeepIdleTickMs  = state.getAttributeValue("lastDeepIdleTickMs")?.toLongOrNull() ?: 0L
        mealsGivenThisCycle = state.getAttributeValue("mealsGivenThisCycle")?.toIntOrNull() ?: 0
        highScoreJson       = state.getAttributeValue("highScoreJsonV2") // v2: ageDays now driven by dayTimer
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    /**
     * Serialise [state] into [petStateJson] and write to the cross-IDE shared file.
     *
     * Returns false (and writes nothing) when the state file on disk holds a
     * clearly newer copy of the same pet — e.g. a second PyCharm install that
     * started with an older save. The caller should reload from disk instead.
     */
    fun savePetState(state: PetState): Boolean {
        if (isStaleAgainstDisk(state)) return false
        val raw = toRaw(state)
        petStateJson = gson.toJson(raw)
        petStateSeal = sealRaw(raw)
        lastSaveTimestamp = System.currentTimeMillis()
        saveToSharedFile(state)
        return true
    }

    /**
     * Deserialise [petStateJson] into a PetState, applying sanitisation for
     * fields that may be missing in saves from older plugin versions.
     *
     * If the cross-IDE shared file is newer than the local copy (e.g. VS Code
     * or OpenCode saved more recently), the shared file wins and the IntelliJ
     * state is promoted so the next save picks it up.
     *
     * Returns null if there is no saved state or the JSON is corrupt.
     */
    fun loadPetState(): PetState? {
        val localState: PetState? = petStateJson?.let { json ->
            try {
                val raw = gson.fromJson(json, RawPetState::class.java) ?: return@let null
                Integrity.verifySeal(sanitise(raw), petStateSeal)
            } catch (_: JsonSyntaxException) {
                null
            }
        }

        // If the on-disk file is newer than our in-memory XML copy (e.g. after
        // an IDE restart), promote it so elapsed-time calculations stay accurate.
        // PyCharm only reads its own file — no cross-IDE promotion.
        val shared = loadFromSharedFile()
        val sharedIsFurtherAlong = shared != null && localState != null &&
            shared.first.spawnedAt == localState.spawnedAt &&
            shared.first.dayTimer > localState.dayTimer + STALE_AGE_MARGIN_DAYS
        if (shared != null && (shared.second > lastSaveTimestamp || sharedIsFurtherAlong) && shared.first.alive) {
            val raw = toRaw(shared.first)
            petStateJson      = gson.toJson(raw)
            petStateSeal      = sealRaw(raw)
            lastSaveTimestamp = shared.second
            return shared.first
        }

        return localState
    }

    /**
     * Deserialise a serialised PetState from elsewhere (the phone's copy in the
     * sync gist) with the same defaults and migrations as a save, or null if it
     * isn't one. Unsealed: the caller decides what the pet may count for.
     */
    fun parsePetJson(json: String): PetState? = try {
        gson.fromJson(json, RawPetState::class.java)?.let { sanitise(it) }
    } catch (_: Exception) {
        null
    }

    // ── High score helpers ─────────────────────────────────────────────────

    /**
     * Deserialise [highScoreJson] into a [HighScore], or null if none saved.
     */
    fun loadHighScore(): HighScore? {
        val json = highScoreJson ?: return null
        return try {
            gson.fromJson(json, HighScore::class.java)
        } catch (_: Exception) {
            null
        }
    }

    /** Serialise [score] into [highScoreJson]. */
    fun saveHighScore(score: HighScore) {
        highScoreJson = gson.toJson(score)
    }

    /** Clear the saved high score. */
    fun clearHighScore() {
        highScoreJson = null
    }

    // ── Cross-IDE shared state ─────────────────────────────────────────────

    private data class SharedStateFile(
        val state: RawPetState?,
        val savedAt: Long?,
        /** Integrity seal over [state] (see Integrity.kt). Absent in files from older builds. */
        val seal: String? = null,
    )

    /**
     * Seal a serialised state exactly as a reader will see it after
     * deserialising, so load-time defaults and migrations never break the seal.
     */
    private fun sealRaw(raw: RawPetState): String = Integrity.sealState(sanitise(raw))

    /** Returns the base directory for all codotchi PyCharm state files. */
    private fun getBaseDir(): File {
        val base = if (System.getProperty("os.name").lowercase().contains("win")) {
            System.getenv("APPDATA") ?: "${System.getProperty("user.home")}/AppData/Roaming"
        } else {
            "${System.getProperty("user.home")}/.config"
        }
        return File(base, "codotchi/pycharm")
    }

    /**
     * Returns the first 12 hex characters of SHA-256 of the project base path
     * (lower-cased on Windows for case-insensitive consistency).
     * Returns null if [projectBasePath] is null.
     */
    private fun projectHash(projectBasePath: String?): String? {
        if (projectBasePath == null) return null
        val normalised = if (System.getProperty("os.name").lowercase().contains("win"))
            projectBasePath.lowercase() else projectBasePath
        val bytes = MessageDigest.getInstance("SHA-256").digest(normalised.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }.take(12)
    }

    /** Absolute path to the shared (global) state file. */
    private fun getSharedStatePath(): File = File(getBaseDir(), "state.json")

    /**
     * Absolute path to the project-specific state file, or null if
     * [projectBasePath] is null (no project open).
     */
    private fun getProjectStatePath(projectBasePath: String?): File? {
        val hash = projectHash(projectBasePath) ?: return null
        return File(getBaseDir(), "$hash/state.json")
    }

    /**
     * Returns the active state file path based on the perWorkspacePet setting.
     * Falls back to the shared path if no project is open.
     */
    fun getActiveStatePath(projectBasePath: String?): File {
        stateFileOverride?.let { return it }
        val settings = service<CodotchiSettings>()
        if (settings.perWorkspacePet) {
            return getProjectStatePath(projectBasePath) ?: getSharedStatePath()
        }
        return getSharedStatePath()
    }

    /**
     * Copies the shared state file to the project-specific path if the project
     * file does not yet exist. Used on first enable of perWorkspacePet.
     * Safe to call multiple times — no-ops if destination already exists.
     */
    fun copySharedToProject(projectBasePath: String?) {
        try {
            val src = getSharedStatePath()
            val dst = getProjectStatePath(projectBasePath) ?: return
            if (dst.exists()) return
            if (!src.exists()) return
            dst.parentFile?.mkdirs()
            src.copyTo(dst, overwrite = false)
        } catch (_: Exception) {
            // Best-effort — never crash the plugin.
        }
    }

    /**
     * One-time migration: if the old gotchi/pycharm/state.json exists but the new
     * codotchi/pycharm/state.json does not, copy it across so existing pets survive.
     * Safe to call on every startup — no-ops once the new file exists.
     */
    fun migrateStateFolder() {
        try {
            val newFile = getSharedStatePath()
            if (newFile.exists()) return // already migrated
            val base = if (System.getProperty("os.name").lowercase().contains("win")) {
                System.getenv("APPDATA") ?: "${System.getProperty("user.home")}/AppData/Roaming"
            } else {
                "${System.getProperty("user.home")}/.config"
            }
            val oldFile = File(base, "gotchi/pycharm/state.json")
            if (!oldFile.exists()) return
            newFile.parentFile?.mkdirs()
            oldFile.copyTo(newFile, overwrite = false)
        } catch (_: Exception) {
            // Best-effort migration — never crash the plugin.
        }
    }

    /**
     * Write the current pet state to the active state file (shared or project-specific).
     * Failures are silently swallowed — the file is best-effort only.
     */
    private fun saveToSharedFile(state: PetState) {
        if (!state.alive) return
        try {
            val file = getActiveStatePath(currentProjectBasePath)
            file.parentFile?.mkdirs()
            val raw = toRaw(state)
            val payload = SharedStateFile(state = raw, savedAt = System.currentTimeMillis(), seal = sealRaw(raw))
            rotateBackups(file)
            writeAtomically(file, gson.toJson(payload))
        } catch (_: Exception) {
            // Best-effort — never crash the plugin if the shared file is unavailable.
        }
    }

    /**
     * True when the active state file holds the same pet (same spawnedAt, alive)
     * at least [STALE_AGE_MARGIN_DAYS] older than [state] — i.e. writing [state]
     * would roll the pet back.
     */
    fun isStaleAgainstDisk(state: PetState): Boolean {
        if (!state.alive) return false
        val disk = loadFromSharedFile()?.first ?: return false
        return disk.alive && disk.spawnedAt == state.spawnedAt &&
            disk.dayTimer > state.dayTimer + STALE_AGE_MARGIN_DAYS
    }

    /** Write via a temp file + rename so a crash mid-write never leaves a truncated file. */
    private fun writeAtomically(file: File, text: String) {
        val tmp = File(file.parentFile, "${file.name}.tmp")
        tmp.writeText(text)
        try {
            java.nio.file.Files.move(tmp.toPath(), file.toPath(),
                java.nio.file.StandardCopyOption.REPLACE_EXISTING,
                java.nio.file.StandardCopyOption.ATOMIC_MOVE)
        } catch (_: java.nio.file.AtomicMoveNotSupportedException) {
            java.nio.file.Files.move(tmp.toPath(), file.toPath(),
                java.nio.file.StandardCopyOption.REPLACE_EXISTING)
        }
    }

    private fun backupFile(file: File, n: Int) = File(file.parentFile, "${file.name}.bak$n")

    /**
     * Keep the last [BACKUP_COUNT] good saves as state.json.bak1..N, refreshed
     * at most every [BACKUP_INTERVAL_MS]. Only copies the current file if it parses.
     */
    private fun rotateBackups(file: File) {
        try {
            if (!file.exists() || readStateFile(file) == null) return
            val newest = backupFile(file, 1)
            if (newest.exists() && System.currentTimeMillis() - newest.lastModified() < BACKUP_INTERVAL_MS) return
            for (n in BACKUP_COUNT downTo 2) {
                val prev = backupFile(file, n - 1)
                if (prev.exists()) prev.copyTo(backupFile(file, n), overwrite = true)
            }
            file.copyTo(newest, overwrite = true)
            newest.setLastModified(System.currentTimeMillis())
        } catch (_: Exception) {
            // Best-effort.
        }
    }

    private fun readStateFile(file: File): Pair<PetState, Long>? {
        return try {
            if (!file.exists()) return null
            val raw = gson.fromJson(file.readText(), SharedStateFile::class.java) ?: return null
            val rawState = raw.state ?: return null
            val savedAt  = raw.savedAt ?: return null
            Pair(Integrity.verifySeal(sanitise(rawState), raw.seal), savedAt)
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Read the active state file, falling back to the newest readable backup
     * when the file is missing or corrupt.
     * Returns a (PetState, savedAt) pair, or null if nothing is readable.
     */
    private fun loadFromSharedFile(): Pair<PetState, Long>? {
        return try {
            val file = getActiveStatePath(currentProjectBasePath)
            readStateFile(file)
                ?: (1..BACKUP_COUNT).firstNotNullOfOrNull { readStateFile(backupFile(file, it)) }
        } catch (_: Exception) {
            null
        }
    }

    companion object {
        const val STALE_AGE_MARGIN_DAYS = 1.0
        const val BACKUP_COUNT = 3
        const val BACKUP_INTERVAL_MS = 10 * 60 * 1000L
    }

    /**
     * Public version of [loadFromSharedFile] used by [CodotchiPlugin.reloadFromDisk]
     * for cross-window sync.  Returns null when the file is absent or unparseable.
     */
    fun loadSharedFileForSync(): Pair<PetState, Long>? = loadFromSharedFile()

    /**
     * Return the parent directory of the active state file as a [Path],
     * or null if it cannot be determined.  Used by the JVM WatchService.
     */
    fun getSharedStateDir(): Path? {
        return try {
            getActiveStatePath(currentProjectBasePath).parentFile?.toPath()
        } catch (_: Exception) {
            null
        }
    }

    // ── Internal raw DTO (maps 1:1 to JSON fields) ─────────────────────────

    /** Nullable mirror of PetState — all fields nullable so Gson never throws. */
    private data class RawPetState(
        val name: String?,
        val petType: String?,
        val color: String?,
        val spriteType: String?,
        val hunger: Int?,
        val happiness: Int?,
        val discipline: Int?,
        val energy: Int?,
        val health: Int?,
        val weight: Int?,
        val ageDays: Int?,
        val stage: String?,
        val character: String?,
        val alive: Boolean?,
        val sick: Boolean?,
        val sleeping: Boolean?,
        val mood: String?,
        val sprite: String?,
        val careScore: Double?,
        val ticksAlive: Int?,
        val poops: Int?,
        val ticksSinceLastPoop: Int?,
        val nextPoopIntervalTicks: Int?,   // may be absent in v0.0.1 saves
        val consecutiveSnacks: Int?,
        val hungerZeroTicks: Int?,
        val medicineDosesGiven: Int?,
        val wasSickToday: Boolean?,         // absent in older saves
        val evolutionHeldUntilDay: Double? = null, // absent in older saves
        val nameChosen: Boolean? = null,    // absent in saves before naming-after-hatch
        val dayTimer: Double?,             // absent in saves before v1.1.0
        val careScoreHungerSum: Long?,
        val careScoreHappinessSum: Long?,
        val careScoreHealthSum: Long?,
        val careScoreTicks: Long?,
        val events: List<String>?,
        val recentEventLog: List<String>?,  // absent in saves before v0.0.5
        val spawnedAt: Long?,               // absent in saves before v0.0.5
        val diedAt: Long?,                  // absent in saves before v2.27.3
        val mealsGivenThisCycle: Int?,      // absent in saves before v2.39.1
        val snacksGivenThisCycle: Int?,     // absent in saves before v0.0.5
        val snacksOnFloor: Int?,            // absent in saves before v2.6.0
        val paused: Boolean?,               // absent in saves before v2.5.3
        val wasIdle: Boolean?,              // absent in saves before v0.1.4
        val wasDeepIdle: Boolean?,          // absent in saves before v0.2.0
        // absent in saves before v0.4.0
        val activeAttentionCall: String?,
        val attentionCallActiveTicks: Int?,
        val attentionCallCooldowns: Map<String, Double>?, // Gson deserialises numbers as Double
        val neglectCount: Int?,              // back-compat: absent in saves v0.5.0+
        val careMistakes: Double?,
        val lifetimeCareMistakes: Int?,
        val ticksWithUncleanedPoop: Int?,
        val ticksSinceLastMisbehaviour: Int?,
        val ticksSinceLastGift: Int?,
        val poopOverLimitTicks: Int? = null,
        val ticksSinceLastPlayCall: Int? = null,
        val ticksSinceLastPatCall: Int? = null,
        val ticksSinceLastCraving: Int? = null,
        val ticksSinceLastBreakCall: Int? = null,
        val breakNapTicksRemaining: Int? = null,
        val cravingFood: String? = null,
        val devModeEverUsed: Boolean? = null,        // absent in saves before leaderboard integrity
        val lastAgeBumpDate: String? = null,         // absent in saves before the daily age bump
        val leaderboardIneligible: String? = null,   // absent in saves before leaderboard integrity
        val schemaVersion: Int? = null,              // absent in saves before v2.29.0
        val petXp: Int? = null,
        val petLevel: Int? = null,
        val trainer: Map<String, Any?>? = null,
        val dailies: Map<String, Any?>? = null,    // absent in saves before daily challenges
        val pendingBosses: List<*>? = null,        // absent in saves before boss unlocks (v2.30.0)
        // Social (schemaVersion 2, v2.36.0). Typed Any? so a malformed value loads as a
        // default (see socialFromRaw) instead of failing the whole Gson parse.
        val generation: Any? = null,
        val friend: Any? = null,
        val otherFriends: Any? = null,
        val visit: Any? = null,
        val ticksSinceLastVisit: Any? = null,
        val partner: Any? = null,
        val heirEgg: Any? = null,
        val seniorSinceDay: Any? = null,
        val proposal: Any? = null,
        val proposalCooldownTicks: Any? = null,
        val items: Any? = null,
        val decor: Any? = null,
        val companion: Any? = null,
    )

    private fun sanitise(r: RawPetState): PetState {
        val petType = r.petType ?: "codeling"
        // nextPoopIntervalTicks absent in v0.0.1 saves — resample on load
        val nextPoop = r.nextPoopIntervalTicks ?: sampleNextPoopInterval(petType)

        val partial = PetState(
                    name                  = r.name                  ?: "Codotchi",
            petType               = petType,
            color                 = r.color                 ?: "neon",
            spriteType            = r.spriteType            ?: "classic",
            hunger                = r.hunger                ?: 50,
            happiness             = r.happiness             ?: 50,
            discipline            = r.discipline            ?: 50,
            energy                = r.energy                ?: 100,
            health                = r.health                ?: 100,
            weight                = r.weight                ?: 40,
            ageDays               = r.ageDays               ?: 0,
            stage                 = r.stage                 ?: "egg",
            character             = r.character             ?: "",
            alive                 = r.alive                 ?: true,
            sick                  = r.sick                  ?: false,
            sleeping              = r.sleeping              ?: false,
            mood                  = r.mood                  ?: "",
            sprite                = r.sprite                ?: "",
            careScore             = r.careScore             ?: 0.5,
            ticksAlive            = r.ticksAlive            ?: 0,
            poops                 = r.poops                 ?: 0,
            ticksSinceLastPoop    = r.ticksSinceLastPoop    ?: 0,
            nextPoopIntervalTicks = nextPoop,
            consecutiveSnacks     = r.consecutiveSnacks     ?: 0,
            hungerZeroTicks       = r.hungerZeroTicks       ?: 0,
            medicineDosesGiven    = r.medicineDosesGiven    ?: 0,
            // Back-compat: old saves count a currently sick pet as sick today.
            wasSickToday          = r.wasSickToday          ?: (r.sick ?: false),
            evolutionHeldUntilDay = r.evolutionHeldUntilDay,
            // Back-compat: pets from before naming-after-hatch already have their name
            nameChosen            = r.nameChosen ?: true,
            // Back-compat: old saves lack dayTimer; seed from ageDays integer
            dayTimer              = r.dayTimer              ?: (r.ageDays ?: 0).toDouble(),
            careScoreHungerSum    = r.careScoreHungerSum    ?: 0L,
            careScoreHappinessSum = r.careScoreHappinessSum ?: 0L,
            careScoreHealthSum    = r.careScoreHealthSum    ?: 0L,
            careScoreTicks        = r.careScoreTicks        ?: 0L,
            events                = emptyList(),
            recentEventLog        = r.recentEventLog        ?: emptyList(),
            wasIdle               = r.wasIdle               ?: false,
            wasDeepIdle           = r.wasDeepIdle           ?: false,
            spawnedAt             = r.spawnedAt             ?: System.currentTimeMillis(),
            // A pet saved dead before diedAt existed gets "now". Its real death
            // time is lost, but from here on it stays fixed.
            diedAt                = r.diedAt ?: if (r.alive ?: true) 0L else System.currentTimeMillis(),
            mealsGivenThisCycle   = (r.mealsGivenThisCycle ?: 0).coerceAtLeast(0),
            snacksGivenThisCycle  = r.snacksGivenThisCycle ?: 0,
            snacksOnFloor         = r.snacksOnFloor         ?: 0,
            paused                = r.paused                ?: false,
            activeAttentionCall        = r.activeAttentionCall,
            attentionCallActiveTicks   = r.attentionCallActiveTicks   ?: 0,
            attentionCallCooldowns     = r.attentionCallCooldowns
                                            ?.mapValues { it.value.toInt() }
                                            ?: emptyMap(),
            // Back-compat: old saves used "neglectCount"; migrate to careMistakes.
            careMistakes               = r.careMistakes           ?: (r.neglectCount?.toDouble() ?: 0.0),
            lifetimeCareMistakes       = r.lifetimeCareMistakes   ?: (r.neglectCount ?: 0),
            ticksWithUncleanedPoop     = r.ticksWithUncleanedPoop     ?: 0,
            ticksSinceLastMisbehaviour = r.ticksSinceLastMisbehaviour ?: 0,
            ticksSinceLastGift         = r.ticksSinceLastGift         ?: 0,
            poopOverLimitTicks         = r.poopOverLimitTicks         ?: 0,
            ticksSinceLastPlayCall     = r.ticksSinceLastPlayCall     ?: 0,
            ticksSinceLastPatCall      = r.ticksSinceLastPatCall      ?: 0,
            ticksSinceLastCraving      = r.ticksSinceLastCraving      ?: 0,
            ticksSinceLastBreakCall    = r.ticksSinceLastBreakCall    ?: 0,
            breakNapTicksRemaining     = r.breakNapTicksRemaining     ?: 0,
            cravingFood                = r.cravingFood?.takeIf { it == "meal" || it == "snack" },
            devModeEverUsed            = r.devModeEverUsed            ?: false,
            lastAgeBumpDate            = r.lastAgeBumpDate,
            leaderboardIneligible      = r.leaderboardIneligible?.takeIf { it == "tampered" || it == "unverified" || it == "deathless" } ?: "",
            // Version 0 (no schemaVersion) → 1: progression fields start empty.
            schemaVersion              = SCHEMA_VERSION,
            petXp                      = maxOf(0, r.petXp ?: 0),
            petLevel                   = levelProgress(r.petXp ?: 0).level,
            trainer                    = trainerFromRaw(r.trainer),
            dailies                    = dailiesFromRaw(r.dailies),
            pendingBosses              = pendingBossesFromRaw(r.pendingBosses, levelProgress(r.petXp ?: 0).level),
        )
        // Version 1 → 2: social fields start empty.
        return withSocialFields(partial, socialFromRaw(mapOf(
            "generation" to r.generation,
            "friend" to r.friend,
            "otherFriends" to r.otherFriends,
            "dayTimer" to (r.dayTimer ?: (r.ageDays ?: 0).toDouble()),
            "visit" to r.visit,
            "ticksSinceLastVisit" to r.ticksSinceLastVisit,
            "partner" to r.partner,
            "heirEgg" to r.heirEgg,
            "seniorSinceDay" to r.seniorSinceDay,
            "proposal" to r.proposal,
            "proposalCooldownTicks" to r.proposalCooldownTicks,
            "items" to r.items,
            "decor" to r.decor,
            "companion" to r.companion,
            "spriteType" to partial.spriteType,
        ))).let { migrateFloorDecor(it) }
    }

    private fun toRaw(s: PetState): RawPetState = socialToRaw(s).let { social -> RawPetState(
        name                  = s.name,
        petType               = s.petType,
        color                 = s.color,
        spriteType            = s.spriteType,
        hunger                = s.hunger,
        happiness             = s.happiness,
        discipline            = s.discipline,
        energy                = s.energy,
        health                = s.health,
        weight                = s.weight,
        ageDays               = s.ageDays,
        stage                 = s.stage,
        character             = s.character,
        alive                 = s.alive,
        sick                  = s.sick,
        sleeping              = s.sleeping,
        mood                  = s.mood,
        sprite                = s.sprite,
        careScore             = s.careScore,
        ticksAlive            = s.ticksAlive,
        poops                 = s.poops,
        ticksSinceLastPoop    = s.ticksSinceLastPoop,
        nextPoopIntervalTicks = s.nextPoopIntervalTicks,
        consecutiveSnacks     = s.consecutiveSnacks,
        hungerZeroTicks       = s.hungerZeroTicks,
        medicineDosesGiven    = s.medicineDosesGiven,
        wasSickToday          = s.wasSickToday,
        evolutionHeldUntilDay = s.evolutionHeldUntilDay,
        nameChosen            = s.nameChosen,
        dayTimer              = s.dayTimer,
        careScoreHungerSum    = s.careScoreHungerSum,
        careScoreHappinessSum = s.careScoreHappinessSum,
        careScoreHealthSum    = s.careScoreHealthSum,
        careScoreTicks        = s.careScoreTicks,
        events                = s.events,
        recentEventLog        = s.recentEventLog,
        wasIdle               = s.wasIdle,
        wasDeepIdle           = s.wasDeepIdle,
        spawnedAt             = s.spawnedAt,
        diedAt                = s.diedAt,
        mealsGivenThisCycle   = s.mealsGivenThisCycle,
        snacksGivenThisCycle  = s.snacksGivenThisCycle,
        snacksOnFloor         = s.snacksOnFloor,
        paused                = s.paused,
        activeAttentionCall        = s.activeAttentionCall,
        attentionCallActiveTicks   = s.attentionCallActiveTicks,
        attentionCallCooldowns     = s.attentionCallCooldowns.mapValues { it.value.toDouble() },
        neglectCount               = null,
        careMistakes               = s.careMistakes,
        lifetimeCareMistakes       = s.lifetimeCareMistakes,
        ticksWithUncleanedPoop     = s.ticksWithUncleanedPoop,
        ticksSinceLastMisbehaviour = s.ticksSinceLastMisbehaviour,
        ticksSinceLastGift         = s.ticksSinceLastGift,
        poopOverLimitTicks         = s.poopOverLimitTicks,
        ticksSinceLastPlayCall     = s.ticksSinceLastPlayCall,
        ticksSinceLastPatCall      = s.ticksSinceLastPatCall,
        ticksSinceLastCraving      = s.ticksSinceLastCraving,
        ticksSinceLastBreakCall    = s.ticksSinceLastBreakCall,
        breakNapTicksRemaining     = s.breakNapTicksRemaining,
        cravingFood                = s.cravingFood,
        devModeEverUsed            = s.devModeEverUsed,
        lastAgeBumpDate            = s.lastAgeBumpDate,
        leaderboardIneligible      = s.leaderboardIneligible,
        schemaVersion              = s.schemaVersion,
        petXp                      = s.petXp,
        petLevel                   = s.petLevel,
        trainer                    = mapOf(
            "xp" to s.trainer.xp,
            "level" to s.trainer.level,
            "achievements" to s.trainer.achievements,
            "counters" to s.trainer.counters,
            "xpDay" to s.trainer.xpDay,
            "xpToday" to s.trainer.xpToday,
            "xpHour" to s.trainer.xpHour,
            "xpThisHour" to s.trainer.xpThisHour,
            "scoopCoins" to s.trainer.scoopCoins,
            "coinDay" to s.trainer.coinDay,
            "coinsToday" to s.trainer.coinsToday,
            "shopOwned" to s.trainer.shopOwned,
            "lastShopToyAt" to s.trainer.lastShopToyAt,
            "shopEnergyUse" to s.trainer.shopEnergyUse,
            "wornHat" to s.trainer.wornHat,
            "placedItems" to s.trainer.placedItems,
            "itemWear" to s.trainer.itemWear.mapValues { (_, w) -> mapOf("breakAt" to w.breakAt, "daysLeft" to w.daysLeft) },
            "brokenItems" to s.trainer.brokenItems,
        ),
        dailies                    = mapOf(
            "day" to s.dailies.day,
            "picks" to s.dailies.picks,
            "baseline" to s.dailies.baseline,
            "done" to s.dailies.done,
            "streak" to s.dailies.streak,
            "streakDay" to s.dailies.streakDay,
        ),
        pendingBosses              = s.pendingBosses,
        generation                 = social["generation"],
        friend                     = social["friend"],
        otherFriends               = social["otherFriends"],
        visit                      = social["visit"],
        ticksSinceLastVisit        = social["ticksSinceLastVisit"],
        partner                    = social["partner"],
        heirEgg                    = social["heirEgg"],
        seniorSinceDay             = social["seniorSinceDay"],
        proposal                   = social["proposal"],
        proposalCooldownTicks      = social["proposalCooldownTicks"],
        items                      = social["items"],
        decor                      = social["decor"],
        companion                  = social["companion"],
    ) }
}

// ---------------------------------------------------------------------------
// HighScore — persisted record of the best run
// ---------------------------------------------------------------------------

/**
 * Summary of the best run ever recorded.
 * Compared by ageDays; ties broken by real-world elapsed time (longer wins).
 */
data class HighScore(
    val ageDays:   Int,
    val name:      String,
    val stage:     String,
    val petType:   String,
    val color:     String,
    val spawnedAt: Long,
    val diedAt:    Long,
)
