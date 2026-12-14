package com.codotchi

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser

/**
 * PhoneLink.kt
 *
 * Kotlin mirror of the publishing half of packages/core/src/phoneLink.ts:
 * "Link with the phone app" writes this IDE's pet to its own file
 * (`codotchi-pycharm.json`) in the user's secret sync gist, so the Codotchi
 * phone app can show it. Reading the phone's copy back (Sync) is in PhoneSync.kt.
 *
 * Pure (the HTTP call is injected) so it can be unit-tested; the IDE glue
 * (token, sign-in, scheduling) is in PhoneLinkService.kt. Keep the constants
 * and the gist logic in step with phoneLink.ts.
 */

const val SYNC_GIST_DESCRIPTION = "Codotchi pet sync (written by the Codotchi IDE plugins; safe to delete)"
const val SYNC_SCHEMA = 1
const val PYCHARM_SYNC_FILE = "codotchi-pycharm.json"
const val PHONE_LINK_SCOPE = "gist"

/** Write at most this often (plus once when the IDE loses focus). */
const val SYNC_PUBLISH_INTERVAL_MS = 2 * 60_000L

private const val GITHUB_API = "https://api.github.com"

/** One HTTP response; the call throws on a network failure. */
data class HttpReply(val status: Int, val body: String)

/** (method, url, JSON body or null) → reply. Adds the auth headers itself. */
typealias GistHttp = (method: String, url: String, body: String?) -> HttpReply

sealed class PublishResult {
    data class Ok(val gistId: String) : PublishResult()
    /** reason: "auth" (token revoked), "network" or "api". */
    data class Failed(val reason: String, val status: Int? = null) : PublishResult()
}

/**
 * The gist file content: `{ schema, host, savedAt, pet, playedAt? }`, with [petJson]
 * as the serialised PetState and [playedAt] when the user last did something
 * with the pet in PyCharm (left out when unknown, like older builds).
 */
fun buildSyncEntryJson(petJson: String, savedAt: Long, playedAt: Long? = null): String {
    val o = JsonObject()
    o.addProperty("schema", SYNC_SCHEMA)
    o.addProperty("host", "pycharm")
    o.addProperty("savedAt", savedAt)
    o.add("pet", JsonParser.parseString(petJson))
    if (playedAt != null) o.addProperty("playedAt", playedAt)
    return o.toString()
}

private fun filesBody(entryJson: String): JsonObject {
    val file = JsonObject().apply { addProperty("content", entryJson) }
    return JsonObject().apply { add("files", JsonObject().apply { add(PYCHARM_SYNC_FILE, file) }) }
}

private fun failure(reply: HttpReply): PublishResult.Failed =
    PublishResult.Failed(if (reply.status == 401) "auth" else "api", reply.status)

/** The sync gist's id from the user's gists (newest 300), or null if there isn't one. Throws on network failure. */
fun findSyncGist(http: GistHttp): Pair<String?, PublishResult.Failed?> {
    for (page in 1..3) {
        val r = http("GET", "$GITHUB_API/gists?per_page=100&page=$page", null)
        if (r.status !in 200..299) return null to failure(r)
        val list = JsonParser.parseString(r.body).takeIf { it.isJsonArray }?.asJsonArray ?: return null to null
        for (g in list) {
            val o = g.takeIf { it.isJsonObject }?.asJsonObject ?: continue
            val desc = o.get("description")?.takeIf { it.isJsonPrimitive }?.asString
            if (desc == SYNC_GIST_DESCRIPTION) return o.get("id").asString to null
        }
        if (list.size() < 100) break
    }
    return null to null
}

/**
 * PATCH PyCharm's file in the known gist, else find the gist, else create it
 * (secret). Only ever sends PyCharm's own file.
 */
fun publishSyncEntry(http: GistHttp, entryJson: String, knownGistId: String?): PublishResult {
    try {
        val body = filesBody(entryJson).toString()
        if (knownGistId != null) {
            val r = http("PATCH", "$GITHUB_API/gists/$knownGistId", body)
            if (r.status in 200..299) return PublishResult.Ok(knownGistId)
            if (r.status != 404) return failure(r)
        }
        val (found, err) = findSyncGist(http)
        if (err != null) return err
        if (found != null) {
            val r = http("PATCH", "$GITHUB_API/gists/$found", body)
            return if (r.status in 200..299) PublishResult.Ok(found) else failure(r)
        }
        val create = filesBody(entryJson).apply {
            addProperty("description", SYNC_GIST_DESCRIPTION)
            addProperty("public", false)
        }
        val r = http("POST", "$GITHUB_API/gists", create.toString())
        if (r.status !in 200..299) return failure(r)
        val id = Gson().fromJson(r.body, JsonObject::class.java)?.get("id")?.asString
        return if (id != null) PublishResult.Ok(id) else PublishResult.Failed("api", r.status)
    } catch (e: java.io.IOException) {
        return PublishResult.Failed("network")
    }
}

/**
 * The 2-minute throttle: a save writes now if the last write was long enough
 * ago, otherwise it waits [delayMs] (one trailing write sends the latest pet).
 */
class PhoneLinkThrottle(private val now: () -> Long = System::currentTimeMillis) {
    private var lastWriteAt = Long.MIN_VALUE / 2

    /** 0 means write now. */
    fun delayMs(): Long = maxOf(0L, lastWriteAt + SYNC_PUBLISH_INTERVAL_MS - now())

    fun markWritten() { lastWriteAt = now() }
}
