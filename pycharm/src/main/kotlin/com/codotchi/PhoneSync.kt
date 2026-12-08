package com.codotchi

import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser

/**
 * PhoneSync.kt
 *
 * Kotlin mirror of the Sync half of packages/core/src/phoneLink.ts ("Sync: the
 * copy played with last wins"): reading the phone's file (`codotchi-phone.json`)
 * from the sync gist and deciding what a Sync does in PyCharm.
 *
 * Pure (the HTTP call is injected) so it can be unit-tested; the IDE glue
 * (confirm dialog, backup, replacing the pet, notifications) is in
 * PhoneLinkService.kt. Keep the rules and the wording in step with phoneLink.ts.
 */

const val PHONE_SYNC_FILE = "codotchi-phone.json"

private const val GITHUB_API = "https://api.github.com"

/** The hosts that may write to the gist; an entry for any other host is ignored. */
private val SYNC_HOSTS = setOf("vscode", "pycharm", "phone")

/** One host's pet, as written to its gist file. [pet] is the serialised PetState. */
data class SyncEntry(
    val host: String,
    val savedAt: Long,
    val pet: JsonObject,
    /** When the user last did something with the pet on that host; null in entries from older builds. */
    val playedAt: Long? = null,
)

/** This host's side of a Sync: its serialised pet (or null), when it was saved, and when it was played with. */
data class SyncSide(val pet: JsonObject?, val savedAt: Long, val playedAt: Long? = null)

/**
 * What a Sync does here (see phoneLink.ts `SyncDecision`):
 *  - NONE: the phone has no pet in the gist yet; send ours.
 *  - DIFFERENT: the phone has a different pet; nothing is replaced.
 *  - TAKE: the phone's copy was played with later; replace ours with it.
 *  - SEND: ours is the same age or newer; send it for the phone.
 */
enum class SyncDecision { NONE, DIFFERENT, TAKE, SEND }

private fun JsonElement?.numberOrNull(): Double? =
    this?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.asDouble?.takeIf { it.isFinite() }

private fun JsonElement?.stringOrNull(): String? =
    this?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isString }?.asString

/** Parse a gist file's content, or null if it isn't a usable entry (same checks as `parseSyncEntry`). */
fun parseSyncEntry(text: String?): SyncEntry? {
    if (text == null) return null
    val o = try { JsonParser.parseString(text) } catch (_: Exception) { return null }
        .takeIf { it.isJsonObject }?.asJsonObject ?: return null
    if (o.get("schema").numberOrNull() != SYNC_SCHEMA.toDouble()) return null
    val host = o.get("host").stringOrNull()?.takeIf { it in SYNC_HOSTS } ?: return null
    val savedAt = o.get("savedAt").numberOrNull() ?: return null
    val pet = o.get("pet")?.takeIf { it.isJsonObject }?.asJsonObject ?: return null
    return SyncEntry(host, savedAt.toLong(), pet, o.get("playedAt").numberOrNull()?.toLong())
}

/** When a copy was last played with: its playedAt, else when it was saved. */
fun syncPlayedAt(savedAt: Long, playedAt: Long?): Long = playedAt ?: savedAt

fun syncPlayedAt(entry: SyncEntry): Long = syncPlayedAt(entry.savedAt, entry.playedAt)

fun syncPlayedAt(side: SyncSide): Long = syncPlayedAt(side.savedAt, side.playedAt)

/** Two serialised pets are the same pet when they hatched at the same moment as the same species. */
fun isSameSyncPet(a: JsonObject, b: JsonObject): Boolean {
    val spawnedA = a.get("spawnedAt").numberOrNull() ?: return false
    val spriteA = a.get("spriteType").stringOrNull() ?: return false
    return spawnedA > 0 && spawnedA == b.get("spawnedAt").numberOrNull() && spriteA == b.get("spriteType").stringOrNull()
}

/** A serialised pet that's on the leaderboard track (not deathless): taking the phone's copy ends that. */
fun isLeaderboardSyncPet(pet: JsonObject): Boolean = pet.get("leaderboardIneligible").stringOrNull() != "deathless"

/**
 * Decide a Sync. With no pet here, that's DIFFERENT: a pet only comes over
 * through "Bring to phone", not Sync.
 */
fun decideSync(local: SyncSide, remote: SyncEntry?): SyncDecision {
    if (remote == null) return SyncDecision.NONE
    if (local.pet == null || !isSameSyncPet(local.pet, remote.pet)) return SyncDecision.DIFFERENT
    if (syncPlayedAt(remote) <= syncPlayedAt(local)) return SyncDecision.SEND
    return SyncDecision.TAKE
}

/**
 * What a Sync tells the user: copied word for word from `syncResultText` in
 * phoneLink.ts with side "ide". [petName] is this host's pet, [other] the
 * other side ("the phone").
 */
fun syncResultText(d: SyncDecision, petName: String, other: String = "the phone"): String = when (d) {
    SyncDecision.NONE -> "${other.replaceFirstChar { it.uppercase() }} hasn't shared a pet yet. $petName was sent, so you can sync it from there."
    SyncDecision.DIFFERENT -> "The phone has a different pet. On the phone, open IDE pets and bring $petName over first."
    SyncDecision.TAKE -> "$petName is up to date with $other."
    SyncDecision.SEND -> "$petName here is the newest, and it's been sent. Press Sync in $other to bring it there."
}

/** Auto-sync: at most this often while PyCharm is in front (phoneLink.ts SYNC_PULL_INTERVAL_MS). */
const val SYNC_PULL_INTERVAL_MS = 2 * 60_000L

/** A focus auto-sync is skipped if one ran less than this long ago (phoneLink.ts SYNC_PULL_MIN_GAP_MS). */
const val SYNC_PULL_MIN_GAP_MS = 15_000L

/** Is an auto-sync due? [lastRunMs] is 0 before the first one (phoneLink.ts autoSyncDue). */
fun autoSyncDue(nowMs: Long, lastRunMs: Long, gapMs: Long): Boolean = lastRunMs <= 0L || nowMs - lastRunMs >= gapMs

/** What an auto-sync says after it took the phone's newer copy (phoneLink.ts syncAutoText). */
fun syncAutoText(petName: String, other: String = "the phone"): String = "$petName was updated from $other."

/**
 * Asked before PyCharm takes the phone's copy of a leaderboard pet, every time,
 * auto-sync included (phoneLink.ts leaderboardTakeAskText).
 */
fun leaderboardTakeAskText(petName: String, ide: String): String =
    "The phone has a newer $petName. Phone pets can't die, so using that copy takes $petName off the leaderboard for good. Replace $petName in $ide with it? A backup of your save is kept."

/** The first auto-sync that would replace the pet asks first (phoneLink.ts syncAutoAskText). */
fun syncAutoAskText(petName: String, other: String = "the phone"): String =
    "${other.replaceFirstChar { it.uppercase() }} has a newer $petName. Use that copy here? A backup of this one is kept."

sealed class PhoneEntryResult {
    /** [gistId] is null when nothing has written a gist yet; [entry] is null when the phone hasn't written its file. */
    data class Ok(val gistId: String?, val entry: SyncEntry?) : PhoneEntryResult()
    /** reason: "auth" (token revoked), "network" or "api". */
    data class Failed(val reason: String, val status: Int? = null) : PhoneEntryResult()
}

/**
 * Read the phone's entry from the sync gist: the known gist, else found by its
 * description (a known gist that's gone, 404, is looked for again). Network
 * failures are reported, not thrown.
 */
fun readPhoneEntry(http: GistHttp, knownGistId: String?): PhoneEntryResult {
    try {
        var gistId = knownGistId
        if (gistId == null) {
            val (found, err) = findSyncGist(http)
            if (err != null) return PhoneEntryResult.Failed(err.reason, err.status)
            gistId = found ?: return PhoneEntryResult.Ok(null, null)
        }
        val r = http("GET", "$GITHUB_API/gists/$gistId", null)
        if (r.status == 404 && knownGistId != null) return readPhoneEntry(http, null)
        if (r.status !in 200..299) return PhoneEntryResult.Failed(if (r.status == 401) "auth" else "api", r.status)
        val files = JsonParser.parseString(r.body).takeIf { it.isJsonObject }?.asJsonObject
            ?.get("files")?.takeIf { it.isJsonObject }?.asJsonObject
        val f = files?.get(PHONE_SYNC_FILE)?.takeIf { it.isJsonObject }?.asJsonObject
            ?: return PhoneEntryResult.Ok(gistId, null)
        var content = f.get("content").stringOrNull()
        // GitHub truncates file content over 1 MB in this response.
        val rawUrl = f.get("raw_url").stringOrNull()
        val truncated = f.get("truncated")?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isBoolean }?.asBoolean == true
        if ((truncated || content == null) && rawUrl != null) {
            content = try {
                http("GET", rawUrl, null).takeIf { it.status in 200..299 }?.body
            } catch (_: java.io.IOException) { null }
        }
        val entry = parseSyncEntry(content)?.takeIf { it.host == "phone" }
        return PhoneEntryResult.Ok(gistId, entry)
    } catch (_: java.io.IOException) {
        return PhoneEntryResult.Failed("network")
    } catch (_: com.google.gson.JsonParseException) {
        return PhoneEntryResult.Failed("api")
    }
}
