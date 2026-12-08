package com.codotchi

import com.codotchi.engine.PetState
import com.codotchi.engine.applyOfflineDecay
import com.google.gson.Gson
import com.google.gson.JsonParser
import com.intellij.credentialStore.CredentialAttributes
import com.intellij.ide.BrowserUtil
import com.intellij.ide.passwordSafe.PasswordSafe
import com.intellij.ide.util.PropertiesComponent
import com.intellij.notification.NotificationAction
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.ui.Messages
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
 *  - Sync ([sync], the webview's "Sync with phone" button): reads the phone's
 *    file back (PhoneSync.kt); the copy played with last wins. Never a
 *    leaderboard pet.
 *  - Auto-sync ([startAutoSync], [autoSync]; CodotchiSettings.phoneLinkAutoSync,
 *    on by default): the same Sync, run quietly at start-up, on focus and
 *    every SYNC_PULL_INTERVAL_MS while PyCharm is active. It only acts on a
 *    newer phone copy, and the first take asks with a notification.
 *
 * Publishing never changes or blocks a save, and its failures are swallowed
 * (one "sign in again" notice on a revoked token).
 */
object PhoneLinkService {
    private val tokenKey = CredentialAttributes("Codotchi", "github-gist")
    private const val GIST_ID_KEY = "codotchi.phoneLink.gistId"
    private const val PLAYED_AT_KEY = "codotchi.phoneLink.playedAt"
    private const val TAKE_CONFIRMED_KEY = "codotchi.phoneLink.takeConfirmed"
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

    /**
     * When the user last did something with the pet in PyCharm (a webview
     * command that changed it; not ticks), or null before the first one.
     * Sent as the entry's `playedAt`: Sync's "played with last".
     */
    fun playedAt(): Long? =
        PropertiesComponent.getInstance().getValue(PLAYED_AT_KEY)?.toLongOrNull()?.takeIf { it > 0L }

    fun setPlayedAt(ms: Long) {
        PropertiesComponent.getInstance().setValue(PLAYED_AT_KEY, ms.toString())
    }

    /** The user acted on the pet just now. */
    fun markPlayed() = setPlayedAt(System.currentTimeMillis())

    @Synchronized
    private fun write(): PublishResult? {
        val item = synchronized(lock) { pending.also { pending = null; if (it != null) throttle.markWritten() } } ?: return null
        val token = PasswordSafe.instance.getPassword(tokenKey)
        if (token.isNullOrBlank()) return PublishResult.Failed("auth")
        val props = PropertiesComponent.getInstance()
        val known = props.getValue(GIST_ID_KEY)
        val result = try {
            publishSyncEntry(gistHttp(token), buildSyncEntryJson(item.first, item.second, playedAt()), known)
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
        return result
    }

    /** Send [petJson] now, on this thread, and say how it went. */
    private fun publishNow(petJson: String, savedAt: Long): PublishResult? {
        synchronized(lock) { trailing?.cancel(false); trailing = null; pending = petJson to savedAt }
        return write()
    }

    // ── Sync (the webview's "Sync with phone" button) ──────────────────────

    /**
     * Sync with the phone: read the phone's file from the gist, decide with
     * [decideSync] (the copy played with last wins), take the phone's copy or
     * send PyCharm's, and say what happened. Leaderboard pets never take the
     * phone's copy. Runs in the background; nothing changes on an error.
     */
    fun sync() = sync(auto = false)

    /**
     * [auto] (auto-sync: start-up, focus, every [SYNC_PULL_INTERVAL_MS]) is
     * quiet: it never asks to sign in, acts only when the phone's copy is
     * newer, and the first take asks with a notification instead of taking.
     */
    private fun sync(auto: Boolean) {
        if (!enabled()) {
            if (!auto) notify("Turn on the phone link in Settings › Tools › Codotchi to sync with the phone.")
            return
        }
        if (!syncInFlight.compareAndSet(false, true)) {
            if (!auto) notify("A sync with the phone is already running.")
            return
        }
        AppExecutorUtil.getAppExecutorService().execute {
            try { runSync(auto) } catch (_: Exception) {
                if (!auto) notify("Couldn't sync with the phone. Nothing was changed.")
            } finally { syncInFlight.set(false) }
        }
    }

    private val syncInFlight = java.util.concurrent.atomic.AtomicBoolean(false)
    @Volatile private var lastAutoSyncMs = 0L
    /** The phone copy (its played-at) the first-time question was shown for, so it's asked once. */
    @Volatile private var autoAskedFor = 0L
    /** The phone copy (its played-at) the user already agreed to take for a leaderboard pet. */
    @Volatile private var leaderboardTakeApproved = 0L
    private var autoSyncTimer: ScheduledFuture<*>? = null

    /** Auto-sync when it's due ([gapMs] since the last one) and turned on. */
    fun autoSync(gapMs: Long) {
        if (!enabled() || !service<CodotchiSettings>().phoneLinkAutoSync) return
        val now = System.currentTimeMillis()
        if (!autoSyncDue(now, lastAutoSyncMs, gapMs)) return
        lastAutoSyncMs = now
        sync(auto = true)
    }

    /** Auto-sync once now, then every [SYNC_PULL_INTERVAL_MS] while PyCharm is the active app. */
    fun startAutoSync() {
        autoSync(0L)
        synchronized(lock) {
            if (autoSyncTimer != null) return
            autoSyncTimer = AppExecutorUtil.getAppScheduledExecutorService().scheduleWithFixedDelay({
                if (ApplicationManager.getApplication().isActive) autoSync(SYNC_PULL_INTERVAL_MS - 5_000L)
            }, SYNC_PULL_INTERVAL_MS, SYNC_PULL_INTERVAL_MS, TimeUnit.MILLISECONDS)
        }
    }

    private fun runSync(auto: Boolean) {
        val token = PasswordSafe.instance.getPassword(tokenKey)
        if (token.isNullOrBlank()) {
            if (!auto) notify("Sign in to GitHub to sync with the phone.", "Sign in") { signIn { sync() } }
            return
        }
        val props = PropertiesComponent.getInstance()
        val read = readPhoneEntry(gistHttp(token), props.getValue(GIST_ID_KEY))
        val remote = when (read) {
            is PhoneEntryResult.Failed -> { if (!auto) syncFailed(read.reason); return }
            is PhoneEntryResult.Ok -> {
                if (read.gistId != null && read.gistId != props.getValue(GIST_ID_KEY)) props.setValue(GIST_ID_KEY, read.gistId)
                read.entry
            }
        }

        val plugin = service<CodotchiPlugin>()
        val persistence = service<CodotchiPersistence>()
        val state = plugin.currentPet()
        val localJson = state?.let { persistence.petStateJson }
            ?.let { try { JsonParser.parseString(it).takeIf { e -> e.isJsonObject }?.asJsonObject } catch (_: Exception) { null } }
        val local = SyncSide(localJson, persistence.lastSaveTimestamp, playedAt())
        val decision = decideSync(local, remote)
        var petName = state?.name ?: "Your pet"

        // Auto-sync only acts when the phone's copy is newer; the publisher sends ours.
        if (auto && decision != SyncDecision.TAKE) return
        if (decision == SyncDecision.DIFFERENT) {
            notify(syncResultText(decision, petName))
            return
        }
        if (decision == SyncDecision.TAKE && remote != null) {
            val leavesLeaderboard = localJson != null && isLeaderboardSyncPet(localJson)
            val taken = takePhoneCopy(remote, state?.name ?: "your pet", auto, leavesLeaderboard) ?: return
            petName = taken.name
        }
        val json = persistence.petStateJson
        if (json != null) {
            val sent = publishNow(json, persistence.lastSaveTimestamp)
            if (sent is PublishResult.Failed && !auto) { syncFailed(sent.reason); return }
        }
        notify(if (auto) syncAutoText(petName) else syncResultText(decision, petName))
    }

    /**
     * Replace PyCharm's pet with the phone's copy: ask the first time, back up
     * the state file, catch the copy up from when the phone saved it, and
     * replace the pet through the normal save path. Null when the user said no
     * or the copy couldn't be used (nothing is changed then).
     */
    private fun takePhoneCopy(remote: SyncEntry, localName: String, auto: Boolean, leavesLeaderboard: Boolean): PetState? {
        val props = PropertiesComponent.getInstance()
        val say: (String) -> Unit = { if (!auto) notify(it) }
        if (leavesLeaderboard) {
            // The phone's copy is deathless, so the pet leaves the leaderboard: always ask.
            val played = syncPlayedAt(remote)
            if (leaderboardTakeApproved != played) {
                if (auto) {
                    if (autoAskedFor == played) return null
                    autoAskedFor = played
                    notify(leaderboardTakeAskText(localName, "PyCharm"), "Use the phone's copy") {
                        leaderboardTakeApproved = played
                        sync()
                    }
                    return null
                }
                var yes = false
                ApplicationManager.getApplication().invokeAndWait {
                    yes = Messages.showYesNoDialog(leaderboardTakeAskText(localName, "PyCharm"), "Codotchi", null) == Messages.YES
                }
                if (!yes) return null
                leaderboardTakeApproved = played
            }
        } else if (!props.getBoolean(TAKE_CONFIRMED_KEY, false)) {
            if (auto) {
                // Ask once per phone copy, without blocking; accepting runs a normal Sync.
                val played = syncPlayedAt(remote)
                if (autoAskedFor == played) return null
                autoAskedFor = played
                notify(syncAutoAskText(localName), "Use the phone's copy") {
                    props.setValue(TAKE_CONFIRMED_KEY, true)
                    sync()
                }
                return null
            }
            var yes = false
            ApplicationManager.getApplication().invokeAndWait {
                yes = Messages.showYesNoDialog(
                    "Replace $localName in PyCharm with the phone's copy? A backup of your save is kept.",
                    "Codotchi", null) == Messages.YES
            }
            if (!yes) return null
            props.setValue(TAKE_CONFIRMED_KEY, true)
        }

        val persistence = service<CodotchiPersistence>()
        val parsed = persistence.parsePetJson(remote.pet.toString())
        if (parsed == null) {
            say("The phone's copy couldn't be read. Nothing was changed.")
            return null
        }
        val elapsedSeconds = ((System.currentTimeMillis() - remote.savedAt) / 1000L).coerceIn(0L, Int.MAX_VALUE.toLong()).toInt()
        // Only deathless pets take the phone's copy, and it stays deathless.
        val taken = applyOfflineDecay(parsed, elapsedSeconds)
            .copy(leaderboardIneligible = "deathless", events = emptyList())
        if (persistence.isStaleAgainstDisk(taken)) {
            say("PyCharm's save of ${taken.name} is further along than the phone's copy, so nothing was changed.")
            return null
        }

        try {
            val file = persistence.getActiveStatePath(persistence.currentProjectBasePath)
            if (file.exists()) file.copyTo(java.io.File(file.parentFile, "${file.name}.before-phone-sync"), overwrite = true)
        } catch (_: Exception) {
            say("Couldn't back up your save, so nothing was changed.")
            return null
        }

        setPlayedAt(syncPlayedAt(remote))
        service<CodotchiPlugin>().replacePet(taken)
        if (leavesLeaderboard) service<CodotchiPlugin>().withdrawAfterPhoneTake(taken)
        return taken
    }

    private fun syncFailed(reason: String) {
        if (reason == "auth") {
            notify("The phone link's GitHub sign-in has expired. Sign in again to sync. Nothing was changed.", "Sign in") { signIn { sync() } }
        } else if (reason == "network") {
            notify("Couldn't reach GitHub. Check your connection.")
        } else {
            notify("GitHub didn't answer as expected. Try Sync again later. Nothing was changed.")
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
