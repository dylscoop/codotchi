package com.codotchi

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

/**
 * PhoneSync.kt: mirrors the Sync tests in vscode/tests/unit/phoneLink.test.ts
 * (decideSync, parseSyncEntry's playedAt, syncResultText's "ide" wording) and
 * the playedAt in PyCharm's own entry.
 */
class PhoneSyncTest {

    private fun pet(spawnedAt: Long = 1000L, spriteType: String = "classic", ineligible: String = "deathless"): JsonObject =
        JsonParser.parseString("""{"name":"Pip","spawnedAt":$spawnedAt,"spriteType":"$spriteType","leaderboardIneligible":"$ineligible"}""").asJsonObject

    private fun phone(savedAt: Long, playedAt: Long? = null, p: JsonObject = pet()) = SyncEntry("phone", savedAt, p, playedAt)

    // ── decideSync

    @Test
    fun `no phone entry is none`() {
        assertEquals(SyncDecision.NONE, decideSync(SyncSide(pet(), 100L, 100L), null))
        assertEquals(SyncDecision.NONE, decideSync(SyncSide(null, 0L), null))
    }

    @Test
    fun `no pet here or a different pet is different`() {
        assertEquals(SyncDecision.DIFFERENT, decideSync(SyncSide(null, 100L), phone(200L)))
        assertEquals(SyncDecision.DIFFERENT, decideSync(SyncSide(pet(spawnedAt = 999L), 100L), phone(200L)))
        assertEquals(SyncDecision.DIFFERENT, decideSync(SyncSide(pet(spriteType = "cat"), 100L), phone(200L)))
        // spawnedAt 0 (never hatched) never matches.
        assertEquals(SyncDecision.DIFFERENT, decideSync(SyncSide(pet(spawnedAt = 0L), 100L), phone(200L, p = pet(spawnedAt = 0L))))
    }

    @Test
    fun `ours played with at the same time or later is send`() {
        assertEquals(SyncDecision.SEND, decideSync(SyncSide(pet(), 50L, 200L), phone(300L, 200L)))
        assertEquals(SyncDecision.SEND, decideSync(SyncSide(pet(), 50L, 300L), phone(300L, 200L)))
    }

    @Test
    fun `the phone played with later is take, leaderboard pet or not`() {
        assertEquals(SyncDecision.TAKE, decideSync(SyncSide(pet(), 50L, 100L), phone(50L, 200L)))
        assertEquals(SyncDecision.TAKE, decideSync(SyncSide(pet(ineligible = ""), 50L, 100L), phone(50L, 200L)))
    }

    @Test
    fun `playedAt falls back to savedAt on both sides`() {
        // Phone saved later than our save, no playedAt anywhere: take.
        assertEquals(SyncDecision.TAKE, decideSync(SyncSide(pet(), 100L), phone(200L)))
        // Our playedAt beats the phone's later savedAt.
        assertEquals(SyncDecision.SEND, decideSync(SyncSide(pet(), 100L, 250L), phone(200L)))
        // The phone's playedAt (older than its savedAt) is what counts.
        assertEquals(SyncDecision.SEND, decideSync(SyncSide(pet(), 150L), phone(400L, 120L)))
        assertEquals(120L, syncPlayedAt(phone(400L, 120L)))
        assertEquals(400L, syncPlayedAt(phone(400L)))
    }

    @Test
    fun `leaderboard pets are spotted by leaderboardIneligible`() {
        assertFalse(isLeaderboardSyncPet(pet(ineligible = "deathless")))
        assertTrue(isLeaderboardSyncPet(pet(ineligible = "")))
        assertTrue(isLeaderboardSyncPet(pet(ineligible = "unverified")))
    }

    // ── parseSyncEntry

    @Test
    fun `parses an entry with and without playedAt`() {
        val e = parseSyncEntry("""{"schema":1,"host":"phone","savedAt":123,"pet":{"name":"Pip"},"playedAt":100}""")!!
        assertEquals("phone", e.host)
        assertEquals(123L, e.savedAt)
        assertEquals(100L, e.playedAt)
        assertEquals("Pip", e.pet.get("name").asString)
        assertNull(parseSyncEntry("""{"schema":1,"host":"phone","savedAt":123,"pet":{}}""")!!.playedAt)
        // A non-number playedAt is ignored, not fatal.
        assertNull(parseSyncEntry("""{"schema":1,"host":"phone","savedAt":123,"pet":{},"playedAt":"x"}""")!!.playedAt)
    }

    @Test
    fun `rejects entries that aren't usable`() {
        assertNull(parseSyncEntry(null))
        assertNull(parseSyncEntry("not json"))
        assertNull(parseSyncEntry("[]"))
        assertNull(parseSyncEntry("""{"schema":2,"host":"phone","savedAt":1,"pet":{}}"""))
        assertNull(parseSyncEntry("""{"schema":1,"host":"watch","savedAt":1,"pet":{}}"""))
        assertNull(parseSyncEntry("""{"schema":1,"host":"phone","savedAt":"1","pet":{}}"""))
        assertNull(parseSyncEntry("""{"schema":1,"host":"phone","savedAt":1,"pet":null}"""))
    }

    // ── PyCharm's own entry

    @Test
    fun `playedAt is written in PyCharm's entry when known`() {
        val withPlayed = JsonParser.parseString(buildSyncEntryJson("""{"name":"Pip"}""", 123L, 99L)).asJsonObject
        assertEquals(99L, withPlayed.get("playedAt").asLong)
        val without = JsonParser.parseString(buildSyncEntryJson("""{"name":"Pip"}""", 123L)).asJsonObject
        assertFalse(without.has("playedAt"))
        // Round trip through the shared parser.
        assertEquals(99L, parseSyncEntry(withPlayed.toString())!!.playedAt)
    }

    // ── Wording (syncResultText, side "ide")

    @Test
    fun `result text matches phoneLink ts`() {
        assertEquals("The phone hasn't shared a pet yet. Pip was sent, so you can sync it from there.", syncResultText(SyncDecision.NONE, "Pip"))
        assertEquals("The phone has a different pet. On the phone, open IDE pets and bring Pip over first.", syncResultText(SyncDecision.DIFFERENT, "Pip"))
        assertEquals("Pip is up to date with the phone.", syncResultText(SyncDecision.TAKE, "Pip"))
        assertEquals("Pip here is the newest, and it's been sent. Press Sync in the phone to bring it there.", syncResultText(SyncDecision.SEND, "Pip"))
        assertEquals("The phone has a newer Pip. Phone pets can't die, so using that copy takes Pip off the leaderboard for good. Replace Pip in PyCharm with it? A backup of your save is kept.", leaderboardTakeAskText("Pip", "PyCharm"))
    }

    @Test
    fun `auto-sync wording matches phoneLink ts`() {
        assertEquals("Stugotchi was updated from the phone.", syncAutoText("Stugotchi"))
        assertEquals("The phone has a newer Pip. Use that copy here? A backup of this one is kept.", syncAutoAskText("Pip"))
    }

    @Test
    fun `auto-sync is due at once, then after its gap`() {
        assertEquals(true, autoSyncDue(1_000L, 0L, SYNC_PULL_INTERVAL_MS))
        assertEquals(false, autoSyncDue(10_000L, 1_000L, SYNC_PULL_MIN_GAP_MS))
        assertEquals(true, autoSyncDue(16_000L, 1_000L, SYNC_PULL_MIN_GAP_MS))
        assertEquals(false, autoSyncDue(1_000L + SYNC_PULL_INTERVAL_MS - 1, 1_000L, SYNC_PULL_INTERVAL_MS))
        assertEquals(true, autoSyncDue(1_000L + SYNC_PULL_INTERVAL_MS, 1_000L, SYNC_PULL_INTERVAL_MS))
    }

    @Test
    fun `sync label shows only while the phone link is on`() {
        assertEquals("Sync with phone", syncLabelFor(true))
        assertEquals("", syncLabelFor(false))
    }

    // ── readPhoneEntry

    @Test
    fun `reads the phone's file from the known gist, or finds it`() {
        val phoneFile = """{"schema":1,"host":"phone","savedAt":5,"pet":{"name":"Pip"},"playedAt":4}"""
        val gist = JsonObject().apply {
            add("files", JsonObject().apply {
                add(PHONE_SYNC_FILE, JsonObject().apply { addProperty("content", phoneFile) })
            })
        }.toString()
        val urls = mutableListOf<String>()
        val http: GistHttp = { _, url, _ ->
            urls += url
            when {
                url.endsWith("/gists/known") -> HttpReply(200, gist)
                url.endsWith("/gists/found") -> HttpReply(200, gist)
                url.contains("/gists?") -> HttpReply(200, """[{"id":"found","description":${com.google.gson.Gson().toJson(SYNC_GIST_DESCRIPTION)}}]""")
                else -> HttpReply(404, "{}")
            }
        }
        val known = readPhoneEntry(http, "known") as PhoneEntryResult.Ok
        assertEquals("known", known.gistId)
        assertEquals(4L, known.entry!!.playedAt)
        // A deleted known gist is looked for again.
        val found = readPhoneEntry(http, "gone") as PhoneEntryResult.Ok
        assertEquals("found", found.gistId)
        assertNotNull(found.entry)
    }

    @Test
    fun `no gist, no phone file, and failures`() {
        val none: GistHttp = { _, _, _ -> HttpReply(200, "[]") }
        assertEquals(PhoneEntryResult.Ok(null, null), readPhoneEntry(none, null))
        val noPhone: GistHttp = { _, _, _ -> HttpReply(200, """{"files":{"codotchi-vscode.json":{"content":"{}"}}}""") }
        assertEquals(PhoneEntryResult.Ok("g", null), readPhoneEntry(noPhone, "g"))
        val revoked: GistHttp = { _, _, _ -> HttpReply(401, "{}") }
        assertEquals(PhoneEntryResult.Failed("auth", 401), readPhoneEntry(revoked, "g"))
        val offline: GistHttp = { _, _, _ -> throw java.io.IOException("offline") }
        assertEquals(PhoneEntryResult.Failed("network"), readPhoneEntry(offline, "g"))
    }
}
