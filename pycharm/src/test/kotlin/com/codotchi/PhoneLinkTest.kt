package com.codotchi

import com.google.gson.JsonParser
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

/**
 * PhoneLink.kt: mirrors vscode/tests/unit/phoneLink.test.ts (publish side) and
 * the throttle in phoneLinkPublisher.test.ts.
 */
class PhoneLinkTest {

    private data class Call(val method: String, val url: String, val body: String?)

    /** A fake GitHub holding gists in memory: id -> (description, files). */
    private class FakeGitHub(val status: Int? = null) {
        val calls = mutableListOf<Call>()
        val gists = mutableMapOf<String, Pair<String, MutableMap<String, String>>>()
        val http: GistHttp = { method, url, body ->
            calls += Call(method, url, body)
            val path = url.removePrefix("https://api.github.com")
            when {
                status != null -> HttpReply(status, "{}")
                method == "GET" && path.startsWith("/gists?") ->
                    HttpReply(200, gists.entries.joinToString(",", "[", "]") { (id, g) -> """{"id":"$id","description":${com.google.gson.Gson().toJson(g.first)}}""" })
                method == "PATCH" -> {
                    val id = path.removePrefix("/gists/")
                    val g = gists[id]
                    if (g == null) HttpReply(404, "{}") else {
                        val files = JsonParser.parseString(body).asJsonObject.getAsJsonObject("files")
                        for ((name, f) in files.entrySet()) g.second[name] = f.asJsonObject.get("content").asString
                        HttpReply(200, "{}")
                    }
                }
                method == "POST" && path == "/gists" -> {
                    val o = JsonParser.parseString(body).asJsonObject
                    val id = "g${gists.size + 1}"
                    val files = mutableMapOf<String, String>()
                    for ((name, f) in o.getAsJsonObject("files").entrySet()) files[name] = f.asJsonObject.get("content").asString
                    gists[id] = o.get("description").asString to files
                    HttpReply(201, """{"id":"$id"}""")
                }
                else -> HttpReply(500, "{}")
            }
        }
    }

    private val entry = buildSyncEntryJson("""{"name":"Pip","hunger":80}""", 123L)

    @Test
    fun `entry has the shared shape`() {
        val o = JsonParser.parseString(entry).asJsonObject
        assertEquals(1, o.get("schema").asInt)
        assertEquals("pycharm", o.get("host").asString)
        assertEquals(123L, o.get("savedAt").asLong)
        assertEquals("Pip", o.getAsJsonObject("pet").get("name").asString)
    }

    @Test
    fun `creates one secret gist, then patches only its own file`() {
        val gh = FakeGitHub()
        assertEquals(PublishResult.Ok("g1"), publishSyncEntry(gh.http, entry, null))
        val post = JsonParser.parseString(gh.calls.first { it.method == "POST" }.body).asJsonObject
        assertFalse(post.get("public").asBoolean)
        assertEquals(SYNC_GIST_DESCRIPTION, post.get("description").asString)

        // VS Code's file is already there; PyCharm must leave it alone.
        gh.gists["g1"]!!.second["codotchi-vscode.json"] = "vs"
        assertEquals(PublishResult.Ok("g1"), publishSyncEntry(gh.http, entry, "g1"))
        val patch = JsonParser.parseString(gh.calls.last().body).asJsonObject.getAsJsonObject("files")
        assertEquals(setOf(PYCHARM_SYNC_FILE), patch.keySet())
        assertEquals("vs", gh.gists["g1"]!!.second["codotchi-vscode.json"])
    }

    @Test
    fun `finds the gist VS Code made instead of making another`() {
        val gh = FakeGitHub()
        gh.gists["other"] = "notes" to mutableMapOf()
        gh.gists["sync"] = SYNC_GIST_DESCRIPTION to mutableMapOf("codotchi-vscode.json" to "vs")
        assertEquals(PublishResult.Ok("sync"), publishSyncEntry(gh.http, entry, null))
        assertEquals(2, gh.gists.size)
    }

    @Test
    fun `a deleted gist is found or made again`() {
        val gh = FakeGitHub()
        assertEquals(PublishResult.Ok("g1"), publishSyncEntry(gh.http, entry, "gone"))
    }

    @Test
    fun `revoked token and network errors are reported, not thrown`() {
        assertEquals(PublishResult.Failed("auth", 401), publishSyncEntry(FakeGitHub(401).http, entry, "g1"))
        val offline: GistHttp = { _, _, _ -> throw java.io.IOException("offline") }
        assertEquals(PublishResult.Failed("network"), publishSyncEntry(offline, entry, "g1"))
    }

    @Test
    fun `throttle writes at most every two minutes`() {
        var now = 1_000_000L
        val t = PhoneLinkThrottle { now }
        assertEquals(0L, t.delayMs())
        t.markWritten()
        now += 10_000
        assertEquals(SYNC_PUBLISH_INTERVAL_MS - 10_000, t.delayMs())
        now += SYNC_PUBLISH_INTERVAL_MS
        assertEquals(0L, t.delayMs())
    }
}
