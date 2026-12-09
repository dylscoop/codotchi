package com.codotchi

import com.google.gson.Gson
import com.intellij.credentialStore.CredentialAttributes
import com.intellij.ide.BrowserUtil
import com.intellij.ide.passwordSafe.PasswordSafe
import com.intellij.notification.NotificationAction
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.util.concurrency.AppExecutorUtil
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * PhoneLinkService.kt
 *
 * The IDE side of "Link with the phone app" (CodotchiSettings.phoneLinkEnabled,
 * off by default), mirroring vscode/src/phoneLinkPublisher.ts:
 *  - after each pet save, write it to PyCharm's file in the sync gist, at most
 *    every 2 minutes plus a trailing write, and once on focus loss;
 *  - its own GitHub token (gist scope only), kept in PasswordSafe apart from
 *    the leaderboard token, from a device-flow sign-in.
 *
 * Write-only: it never reads anything back, never changes or blocks a save,
 * and failures are swallowed (one "sign in again" notice on a revoked token).
 */
object PhoneLinkService {
    private val tokenKey = CredentialAttributes("Codotchi", "github-gist")
    private const val GIST_ID_KEY = "codotchi.phoneLink.gistId"
    private const val NOTIFY_GROUP = "Codotchi Leaderboard"

    private val lock = Any()
    private val throttle = PhoneLinkThrottle()
    private var pending: Pair<String, Long>? = null
    private var trailing: ScheduledFuture<*>? = null
    private var authNoticeShown = false
    @Volatile private var signingIn = false

    private fun enabled(): Boolean = service<CodotchiSettings>().phoneLinkEnabled

    /** The pet was saved: [petJson] is CodotchiPersistence.petStateJson. */
    fun onSaved(petJson: String?, savedAt: Long) {
        if (!enabled() || petJson == null) return
        synchronized(lock) {
            pending = petJson to savedAt
            val wait = throttle.delayMs()
            if (wait == 0L) {
                trailing?.cancel(false); trailing = null
                AppExecutorUtil.getAppExecutorService().execute { write() }
            } else if (trailing == null) {
                trailing = AppExecutorUtil.getAppScheduledExecutorService()
                    .schedule({ synchronized(lock) { trailing = null }; write() }, wait, TimeUnit.MILLISECONDS)
            }
        }
    }

    /** Focus lost: send a pending pet now. */
    fun flush() {
        if (!enabled()) return
        synchronized(lock) { trailing?.cancel(false); trailing = null }
        AppExecutorUtil.getAppExecutorService().execute { write() }
    }

    /** Linking turned off: drop anything unsent. */
    fun stop() {
        synchronized(lock) { trailing?.cancel(false); trailing = null; pending = null }
    }

    /** Linking turned on (settings Apply): sign in if needed, then send [petJson]. */
    fun turnedOn(petJson: String?, savedAt: Long) {
        if (PasswordSafe.instance.getPassword(tokenKey).isNullOrBlank()) {
            signIn { onSaved(petJson, savedAt); flush() }
        } else {
            onSaved(petJson, savedAt); flush()
        }
    }

    @Synchronized
    private fun write() {
        val item = synchronized(lock) { pending.also { pending = null; if (it != null) throttle.markWritten() } } ?: return
        val token = PasswordSafe.instance.getPassword(tokenKey)
        if (token.isNullOrBlank()) return
        val props = com.intellij.ide.util.PropertiesComponent.getInstance()
        val known = props.getValue(GIST_ID_KEY)
        val result = try {
            publishSyncEntry(gistHttp(token), buildSyncEntryJson(item.first, item.second), known)
        } catch (_: Exception) {
            PublishResult.Failed("network")
        }
        when (result) {
            is PublishResult.Ok -> {
                authNoticeShown = false
                if (result.gistId != known) props.setValue(GIST_ID_KEY, result.gistId)
            }
            is PublishResult.Failed -> if (result.reason == "auth" && !authNoticeShown) {
                authNoticeShown = true
                notify("Codotchi: the phone link's GitHub sign-in has expired.", "Sign in") { signIn { flush() } }
            }
        }
    }

    // java.net.http (not HttpURLConnection, which can't send PATCH).
    private val httpClient: HttpClient by lazy {
        HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()
    }

    private fun gistHttp(token: String): GistHttp = { method, url, body ->
        val request = HttpRequest.newBuilder(URI.create(url))
            .timeout(Duration.ofSeconds(15))
            .header("Authorization", "Bearer $token")
            .header("Accept", "application/vnd.github+json")
            .header("User-Agent", "Codotchi-PyCharm")
            .apply { if (body != null) header("Content-Type", "application/json") }
            .method(method, if (body != null) HttpRequest.BodyPublishers.ofString(body) else HttpRequest.BodyPublishers.noBody())
            .build()
        val response = httpClient.send(request, HttpResponse.BodyHandlers.ofString())
        HttpReply(response.statusCode(), response.body() ?: "")
    }

    /** GitHub device flow for a gist-only token (same OAuth app as the leaderboard sign-in). */
    fun signIn(onSuccess: () -> Unit) {
        if (signingIn) return
        signingIn = true
        AppExecutorUtil.getAppExecutorService().execute {
            try {
                val clientId = "Ov23lilG4ngpe3lHdC88"
                val dc = form("https://github.com/login/device/code", "client_id=$clientId&scope=$PHONE_LINK_SCOPE")
                val deviceCode = dc["device_code"] as? String
                val userCode = dc["user_code"] as? String
                if (deviceCode == null || userCode == null) {
                    notify("Codotchi: could not start the GitHub sign-in for the phone link. Try turning it on again.")
                    return@execute
                }
                val verifyUri = (dc["verification_uri"] as? String) ?: "https://github.com/login/device"
                var interval = (dc["interval"] as? Double)?.toLong() ?: 5L
                val deadline = System.currentTimeMillis() + ((dc["expires_in"] as? Double)?.toLong() ?: 900L) * 1000L
                ApplicationManager.getApplication().invokeLater {
                    BrowserUtil.browse(verifyUri)
                    notify("Codotchi phone link: your GitHub code is <b>$userCode</b>. Enter it on the page that just opened. The link asks only for the gist scope.")
                }
                while (System.currentTimeMillis() < deadline) {
                    Thread.sleep(interval * 1000L)
                    val t = form("https://github.com/login/oauth/access_token",
                        "client_id=$clientId&device_code=$deviceCode&grant_type=urn:ietf:params:oauth:grant-type:device_code")
                    val token = t["access_token"] as? String
                    if (!token.isNullOrBlank()) {
                        PasswordSafe.instance.setPassword(tokenKey, token)
                        authNoticeShown = false
                        onSuccess()
                        return@execute
                    }
                    when (val error = t["error"] as? String) {
                        "authorization_pending" -> {}
                        "slow_down" -> interval += 5
                        else -> { notify("Codotchi phone link: ${describeDeviceFlowError(error)}"); return@execute }
                    }
                }
                notify("Codotchi phone link: ${describeDeviceFlowError(null)}")
            } catch (e: Exception) {
                notify("Codotchi phone link: network error during GitHub sign-in.")
            } finally {
                signingIn = false
            }
        }
    }

    private fun form(url: String, body: String): Map<String, Any> {
        val conn = java.net.URL(url).openConnection() as java.net.HttpURLConnection
        conn.requestMethod = "POST"; conn.doOutput = true
        conn.connectTimeout = 10_000; conn.readTimeout = 10_000
        conn.setRequestProperty("Accept", "application/json")
        conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
        conn.outputStream.writer().use { it.write(body) }
        val stream = if (conn.responseCode >= 400) conn.errorStream else conn.inputStream
        @Suppress("UNCHECKED_CAST")
        return (stream?.bufferedReader()?.readText()?.let { Gson().fromJson(it, Map::class.java) } as? Map<String, Any>) ?: emptyMap()
    }

    private fun notify(message: String, actionText: String? = null, action: (() -> Unit)? = null) {
        ApplicationManager.getApplication().invokeLater {
            val n = NotificationGroupManager.getInstance().getNotificationGroup(NOTIFY_GROUP)
                .createNotification("Codotchi", message, NotificationType.INFORMATION)
            if (actionText != null && action != null) n.addAction(NotificationAction.createSimpleExpiring(actionText) { action() })
            n.notify(null)
        }
    }
}
