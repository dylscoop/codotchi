package com.codotchi

import com.google.gson.Gson
import com.google.gson.GsonBuilder
import com.codotchi.engine.PetState
import com.codotchi.engine.SHOP_CATALOG
import com.codotchi.engine.bossAccessFor
import com.codotchi.engine.dailiesView
import com.codotchi.engine.isDeathlessPet
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefJSQuery
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.handler.CefLoadHandler
import org.cef.handler.CefLoadHandlerAdapter
import org.cef.network.CefRequest
import java.awt.BorderLayout
import javax.swing.JPanel

/**
 * CodotchiBrowserPanel — wraps a JCEF browser and bridges the webview
 * message protocol used by sidebar.js.
 *
 * Build process:
 *  1. [buildHtml] reads `/webview/sidebar.html` from the classpath,
 *     strips VS Code-specific placeholders, inlines CSS, the shared
 *     `hostShim.js` (acquireVsCodeApi outside VS Code) and the JS.
 *  2. A [JBCefJSQuery] is installed on load-end, injected as
 *     `window.__vscodeSendMessage` and attached to the shim as
 *     `window.__codotchiSend`, which flushes any messages queued before load-end.
 *  3. [postState] sends a full state snapshot to the webview by calling
 *     `window.dispatchEvent(new MessageEvent('message', {data: <json>}))`.
 *
 * Callers must pass a [messageHandler] to receive commands from the JS.
 * The optional [onReady] callback is invoked after every page load (initial
 * load and any subsequent reloads) once the JS bridge is injected and the
 * page is guaranteed ready to receive messages.  Use it to push an initial
 * state snapshot so the webview never sits in a state-less limbo.
 */
class CodotchiBrowserPanel(
    private val messageHandler: (Map<*, *>) -> Unit,
    parentDisposable: Disposable,
    private val onReady: () -> Unit = {},
) : Disposable {

    private val gson    = Gson()
    private val browser = JBCefBrowser()
    private val jsQuery = JBCefJSQuery.create(browser)

    /** Swing component to embed in the tool-window. */
    val component: JPanel = JPanel(BorderLayout()).also { it.add(browser.component) }

    init {
        // Wire JS → Kotlin: sidebar.js calls window.__vscodeSendMessage(jsonString)
        jsQuery.addHandler { jsonStr ->
            try {
                @Suppress("UNCHECKED_CAST")
                val map = gson.fromJson(jsonStr, Map::class.java) as? Map<*, *>
                if (map != null) messageHandler(map)
            } catch (_: Exception) { /* ignore malformed messages */ }
            null   // no return value needed
        }

        // Inject the bridge after every page load; surface an error message if the
        // page fails to load (e.g. missing resource, JCEF initialisation failure).
        browser.jbCefClient.addLoadHandler(object : CefLoadHandlerAdapter() {
            override fun onLoadEnd(b: CefBrowser, frame: CefFrame, httpStatusCode: Int) {
                if (!frame.isMain) return
                val injectScript = """
                    (function() {
                        window.__vscodeSendMessage = function(jsonStr) {
                            ${jsQuery.inject("jsonStr")}
                        };
                        // hostShim.js routes acquireVsCodeApi().postMessage here.
                        window.__codotchiSend = function(msg) {
                            window.__vscodeSendMessage(JSON.stringify(msg));
                        };
                    })();
                """.trimIndent()
                b.executeJavaScript(injectScript, b.url, 0)
                // A reload starts the page as visible; tell it otherwise so a
                // hidden panel does not animate.
                if (!panelVisible) postMessage(panelVisibilityPayload(false))
                // Notify the caller that the page is ready and the bridge is
                // injected — safe to push state now.
                onReady()
            }

            override fun onLoadError(
                b: CefBrowser,
                frame: CefFrame,
                errorCode: CefLoadHandler.ErrorCode,
                errorText: String?,
                failedUrl: String?,
            ) {
                if (!frame.isMain) return
                val msg = errorText ?: "unknown error"
                val fallbackHtml = """
                    <html><body style='padding:12px;font-family:sans-serif;color:#cc0000;'>
                    <b>Codotchi failed to load the pet panel.</b><br><br>
                    Error: $msg<br><br>
                    Try reopening the tool window or restarting the IDE.
                    </body></html>
                """.trimIndent()
                b.loadURL("data:text/html;charset=utf-8,${java.net.URLEncoder.encode(fallbackHtml, "UTF-8").replace("+", "%20")}")
            }
        }, browser.cefBrowser)

        browser.loadHTML(buildHtml())
    }

    // ── State push ─────────────────────────────────────────────────────────

    /**
     * Push a full state snapshot + mealsGivenThisCycle + highScore + devMode to the webview.
     * Must be called on the EDT (JBCefBrowser.executeJavaScript is EDT-safe).
     */
    fun postState(state: PetState, mealsGivenThisCycle: Int, highScore: HighScore?, devMode: Boolean, unlockedCharacter: String? = null, defaultPetName: String = "Codotchi", liveRank: Int? = null, liveTotalScores: Int? = null, liveSubscribed: Boolean = false, liveLastPushedAt: Long? = null, leaderboardGithubUsername: String? = null, leaderboardAuthExpired: Boolean = false, leaderboardBlockedReason: String? = null) {
        val stateJson     = petStateJson(state)
        val dailiesJson   = gson.toJson(dailiesView(state))
        val highScoreJson = if (highScore != null) gson.toJson(highScore) else "null"
        val unlockedCharJson = if (unlockedCharacter != null) "\"$unlockedCharacter\"" else "null"
        val liveRankJson = if (liveRank != null) liveRank.toString() else "null"
        val liveTotalJson = if (liveTotalScores != null) liveTotalScores.toString() else "null"
        val liveLastPushedJson = if (liveLastPushedAt != null) liveLastPushedAt.toString() else "null"
        val lbUsernameJson = if (leaderboardGithubUsername != null) "\"${leaderboardGithubUsername.replace("\"", "\\\"")}\"" else "null"
        val withdrawalPending = isDeathlessPet(state) && com.intellij.ide.util.PropertiesComponent.getInstance()
            .getBoolean(leaderboardWithdrawalKey(state), false)
        val payload = """{"type":"stateUpdate","state":$stateJson,"dailies":$dailiesJson,"levelsEnabled":${service<CodotchiSettings>().enableLevels},"bossAccess":"${bossAccessFor(devMode, service<CodotchiSettings>().devModeBossBattle, service<CodotchiSettings>().devModeBossBattleAlways)}","socialEnabled":${devMode && service<CodotchiSettings>().devModeSocial},"mealsGivenThisCycle":$mealsGivenThisCycle,"highScore":$highScoreJson,"devMode":$devMode,"unlockedCharacter":$unlockedCharJson,"defaultPetName":"$defaultPetName","cravingItem":${jsonStringOrNull(cravingItemFor(state))},"gift":${giftJson(giftFor(state))},"leaderboardAvailable":true,"leaderboardBlockedReason":${jsonStringOrNull(leaderboardBlockedReason)},"liveRank":$liveRankJson,"liveTotalScores":$liveTotalJson,"liveSubscribed":$liveSubscribed,"liveLastPushedAt":$liveLastPushedJson,"leaderboardGithubUsername":$lbUsernameJson,"leaderboardAuthExpired":$leaderboardAuthExpired,"deathless":${isDeathlessPet(state)},"leaderboardWithdrawalPending":$withdrawalPending,"syncLabel":"${syncLabelFor(service<CodotchiSettings>().phoneLinkEnabled)}","afterlife":${gson.toJson(Afterlife.view(Afterlife.load(), state, service<CodotchiSettings>().afterlifeName))}}"""
        val js = "window.dispatchEvent(new MessageEvent('message', {data: {...$payload, shopCatalog: ${gson.toJson(SHOP_CATALOG)}}}));"
        browser.cefBrowser.executeJavaScript(js, browser.cefBrowser.url, 0)
    }

    /** Send an arbitrary JSON payload to the webview as a MessageEvent. */
    fun postMessage(payload: String) {
        val js = "window.dispatchEvent(new MessageEvent('message', {data: $payload}));"
        browser.cefBrowser.executeJavaScript(js, browser.cefBrowser.url, 0)
    }

    @Volatile private var panelVisible = true

    /**
     * Tell the webview whether the tool window is showing; sidebar.js stops its
     * animation loop while hidden. Only posts on change.
     */
    fun setPanelVisible(visible: Boolean) {
        if (visible == panelVisible) return
        panelVisible = visible
        postMessage(panelVisibilityPayload(visible))
    }

    /**
     * Reload the webview with freshly built HTML (picks up latest settings).
     * Safe to call from any thread — defers to the EDT internally via JCEF.
     */
    fun reload() {
        browser.loadHTML(buildHtml())
    }

    // ── HTML builder ───────────────────────────────────────────────────────

    private fun buildHtml(): String {
        val settings      = ApplicationManager.getApplication().getService(CodotchiSettings::class.java)
        val fontSizeClass = "font-${settings?.fontSize ?: "normal"}"
        val textColor     = settings?.textColor ?: "#cccccc"
        val stageHeight      = stageHeightPx(settings?.stageHeight)
        val reducedMotion    = settings?.reducedMotion ?: false
        val petSize          = settings?.petSize ?: "medium"
        val background       = settings?.background ?: "ordered"
        val backgroundStyle      = settings?.backgroundStyle ?: "scenic"
        val backgroundOpacity    = settings?.backgroundOpacity ?: "medium"
        val backgroundAnimations = settings?.backgroundAnimations ?: true
        val southernHemisphere   = settings?.southernHemisphere ?: false

        val cssText                  = loadResource("/webview/sidebar.css")
        val spriteConstantsText      = loadResource("/webview/spriteConstants.js")
        val customCharactersText     = loadResource("/webview/customCharacters.js")
        val spritesGeneratedText     = loadResource("/webview/sprites.generated.js")
        val spritesText              = loadResource("/webview/sprites.js")
        val minigameArtText          = loadResource("/webview/minigameArt.js")
        val bossArtText              = loadResource("/webview/bossArt.js")
        val backgroundArtText        = loadResource("/webview/backgroundArt.js")
        val hostShimText        = loadResource("/webview/hostShim.js")
        val jsText              = loadResource("/webview/sidebar.js")
        var html        = loadResource("/webview/sidebar.html")

        // Substitute font-size class from settings
        html = html.replace("{{fontSizeClass}}", fontSizeClass)

        // Substitute stage height and reduced motion
        html = html.replace("{{stageHeight}}", stageHeight.toString())
        html = html.replace("{{reducedMotion}}", reducedMotion.toString())
        html = html.replace("{{petSize}}", petSize)
        html = html.replace("{{background}}", background)
        html = html.replace("{{backgroundStyle}}", backgroundStyle)
        html = html.replace("{{backgroundOpacity}}", backgroundOpacity)
        html = html.replace("{{backgroundAnimations}}", backgroundAnimations.toString())
        html = html.replace("{{southernHemisphere}}", southernHemisphere.toString())
        html = html.replace("{{idleResetOnMouseMovement}}", "true")
        html = html.replace("{{leaderboardModeByDefault}}", (settings?.leaderboardModeByDefault == true).toString())

        // Remove the VS Code Content-Security-Policy meta tag — PyCharm uses a native
        // JCEF browser which does not honour webview CSPs and the literal {{cspSource}}
        // placeholder would be left in the DOM if not stripped.
        html = html.replace(Regex("""<meta\s[^>]*Content-Security-Policy[^>]*>"""), "")

        // Inline CSS — replace <link rel="stylesheet" href="{{cssUri}}" />
        // Append a colour override so user preference takes precedence over
        // the CSS default without touching the shared webview CSS file.
        val colorOverride = """
            body { color: $textColor !important; }
        """.trimIndent()
        html = html.replace(
            """<link rel="stylesheet" href="{{cssUri}}" />""",
            "<style>\n$cssText\n$colorOverride\n</style>"
        )

        // The shared shim (vscode/media/hostShim.js) supplies acquireVsCodeApi and
        // queues messages until the load-end bridge sets window.__codotchiSend.
        val shimAndJs = "$hostShimText\n$jsText"

        // Replace <script src="{{spriteConstantsUri}}"></script>, <script src="{{spritesGeneratedUri}}"></script>,
        // <script src="{{spritesUri}}"></script>,
        // and <script src="{{customCharactersUri}}"></script> with inlined scripts in the correct order.
        // constants must be defined before renderSpriteGrid is called.
        html = html.replace(
            """<script src="{{spriteConstantsUri}}"></script>""",
            "<script>\n$spriteConstantsText\n</script>"
        )
        html = html.replace(
            """<script src="{{spritesGeneratedUri}}"></script>""",
            "<script>\n$spritesGeneratedText\n</script>"
        )
        html = html.replace(
            """<script src="{{spritesUri}}"></script>""",
            "<script>\n$spritesText\n</script>"
        )
        html = html.replace(
            """<script src="{{minigameArtUri}}"></script>""",
            "<script>\n$minigameArtText\n</script>"
        )
        html = html.replace(
            """<script src="{{bossArtUri}}"></script>""",
            "<script>\n$bossArtText\n</script>"
        )
        html = html.replace(
            """<script src="{{backgroundArtUri}}"></script>""",
            "<script>\n$backgroundArtText\n</script>"
        )

        // Replace {{customCharactersUri}} placeholder (VS Code uses a URI; PyCharm inlines it here)
        html = html.replace(
            """<script src="{{customCharactersUri}}"></script>""",
            "<script>\n$customCharactersText\n</script>"
        )

        // Replace <script src="{{jsUri}}"></script> with the shim + sidebar.js inlined
        html = html.replace(
            """<script src="{{jsUri}}"></script>""",
            "<script>\n$shimAndJs\n</script>"
        )

        return html
    }

    private fun loadResource(path: String): String =
        CodotchiBrowserPanel::class.java.getResourceAsStream(path)
            ?.bufferedReader()
            ?.readText()
            ?: error("Missing classpath resource: $path")

    // ── Disposable ─────────────────────────────────────────────────────────

    override fun dispose() {
        jsQuery.dispose()
        browser.dispose()
    }
}

/**
 * The pet state as the webview gets it. Nulls are kept (`"friend":null`, …) so the
 * shape matches serialiseState() in gameEngine.ts, which VS Code posts as-is.
 */
internal fun petStateJson(state: PetState): String = STATE_GSON.toJsonTree(state).asJsonObject.apply {
    addProperty("oldAgeCareScore", com.codotchi.engine.oldAgeCareScore(state))
}.toString()

private val STATE_GSON: Gson = GsonBuilder().serializeNulls().create()

/** Webview message that pauses (false) or resumes (true) the pet animation loop. */
internal fun panelVisibilityPayload(visible: Boolean): String =
    """{"type":"panelVisibility","visible":$visible}"""

/** The webview's Sync button label (`syncLabel`): shown only while the phone link is on. */
internal fun syncLabelFor(phoneLinkEnabled: Boolean): String = if (phoneLinkEnabled) "Sync with phone" else ""
