package io.github.solarka892.cloudify.mobile

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.content.pm.ActivityInfo
import android.view.HapticFeedbackConstants
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Channel
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class SecretName {
    lateinit var name: String
}

@InvokeArg
class SecretValue {
    lateinit var name: String
    lateinit var value: String
}

@InvokeArg
class RelayArgs {
    lateinit var method: String
    lateinit var url: String
    lateinit var authorization: String
    lateinit var body: String
}

@InvokeArg
class HapticArgs {
    /** `tap`, `tick` or `thud` (`src/ui/haptics.ts`). */
    lateinit var kind: String
}

@InvokeArg
class PickArgs {
    /** `audio` or `picture`. */
    lateinit var kind: String
    var multiple: Boolean = false
}

@InvokeArg
class SaveArgs {
    /** A finished file in the app's cache. */
    lateinit var path: String
    lateinit var name: String
    lateinit var mime: String
}

@InvokeArg
class DriveArgs {
    /** Show Google's consent screen if the person has not said yes yet. */
    var interactive: Boolean = false
}

@InvokeArg
class TokenArgs {
    lateinit var token: String
}

@InvokeArg
class UrlArgs {
    lateinit var url: String
}

@InvokeArg
class EventHandlerArgs {
    lateinit var handler: Channel
}

/** What the lock screen shows; mirrors `MediaState` in the plugin's Rust. */
@InvokeArg
class MediaState {
    lateinit var title: String
    lateinit var artist: String
    var artwork: String? = null
    var durationMs: Long = 0
    var positionMs: Long = 0
    var playing: Boolean = false
    var hasPrevious: Boolean = false
    var hasNext: Boolean = false
    lateinit var channelName: String
    lateinit var playWord: String
    lateinit var pauseWord: String
    lateinit var previousWord: String
    lateinit var nextWord: String
}

/**
 * Cloudify's Android side, called from the app's Rust (never from the
 * window): the token's safe, sign-in on SoundCloud's page, and the playback
 * service that keeps music going with the screen off.
 */
@TauriPlugin
class MobilePlugin(private val activity: Activity) : Plugin(activity) {
    private val secrets by lazy { SecretStore(activity) }
    private val relay by lazy { WriteRelay(activity) }

    @Command
    fun secretGet(invoke: Invoke) {
        val args = invoke.parseArgs(SecretName::class.java)
        val found = JSObject()
        val value = secrets.get(args.name)
        if (value != null) found.put("value", value)
        invoke.resolve(found)
    }

    @Command
    fun secretSet(invoke: Invoke) {
        val args = invoke.parseArgs(SecretValue::class.java)
        try {
            secrets.set(args.name, args.value)
            invoke.resolve()
        } catch (error: Exception) {
            invoke.reject("the keystore refused: ${error.javaClass.simpleName}")
        }
    }

    @Command
    fun secretDelete(invoke: Invoke) {
        secrets.delete(invoke.parseArgs(SecretName::class.java).name)
        invoke.resolve()
    }

    /** A write sent from the hidden soundcloud.com page; see [WriteRelay]. Answers when SoundCloud does. */
    @Command
    fun relaySend(invoke: Invoke) {
        val args = invoke.parseArgs(RelayArgs::class.java)
        relay.send(
            WriteRelay.Job(args.method, args.url, args.authorization, args.body) { answer ->
                invoke.resolve(JSObject(answer.toString()))
            },
        )
    }

    @Command
    fun signIn(invoke: Invoke) {
        startActivityForResult(invoke, Intent(activity, SignInActivity::class.java), "signedIn")
    }

    /** The key fell out: soundcloud.com, out of sight, may renew it by itself ([SilentSignIn]). */
    @Command
    fun signInSilently(invoke: Invoke) {
        activity.runOnUiThread {
            SilentSignIn.start(activity) { token ->
                val answer = JSObject()
                if (token != null) answer.put("token", token)
                invoke.resolve(answer)
            }
        }
    }

    @ActivityCallback
    private fun signedIn(invoke: Invoke, result: ActivityResult) {
        val answer = JSObject()
        val token = result.data?.getStringExtra(SignInActivity.EXTRA_TOKEN)
        if (result.resultCode == Activity.RESULT_OK && token != null) answer.put("token", token)
        invoke.resolve(answer)
    }

    @Command
    fun setEventHandler(invoke: Invoke) {
        events = invoke.parseArgs(EventHandlerArgs::class.java).handler
        invoke.resolve()
        // A link the app was opened with waited for someone to hear it.
        pendingLink?.let {
            pendingLink = null
            emitLink(it)
        }
    }

    /** Opened from «Share → Cloudify» or a soundcloud.com link: the first launch. */
    override fun load(webView: WebView) {
        super.load(webView)
        // A phone stays upright, as most players do; a tablet (600 dp and wider) turns any way.
        if (activity.resources.configuration.smallestScreenWidthDp < 600) {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT
        }
        linkIn(activity.intent)?.let { emitLink(it) }
        // The system's «back» (the gesture or the button) goes to the app, which closes
        // what is open or steps back; at the start it asks to step aside ([leave]).
        (activity as? ComponentActivity)?.onBackPressedDispatcher?.addCallback(
            activity,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() = emit("back")
            },
        )
        followInsets(webView)
    }

    /**
     * The app draws edge to edge, under the status bar and the gesture bar.
     * WebView does not always tell the page how tall they are (CSS's
     * `env(safe-area-inset-*)` is zero on many versions), so their sizes go
     * to the page as `--safe-top` / `--safe-bottom` on `<html>`. The keyboard
     * shrinks the WebView itself from below: the page gets shorter and a field
     * being typed into stays in sight.
     */
    private fun followInsets(webView: WebView) {
        page = webView
        // A page that loads after the last change asks for the sizes itself (`src/ui/systemBars.ts`).
        webView.addJavascriptInterface(barsBridge, "CloudifyBars")
        ViewCompat.setOnApplyWindowInsetsListener(webView) { _, insets ->
            sendInsets(insets)
            insets
        }
    }

    private var page: WebView? = null

    /** The last sizes sent, `"<top>,<bottom>"` in CSS pixels. Read from WebView's own thread. */
    @Volatile private var lastInsets = "0,0"

    private val barsBridge =
        object {
            @JavascriptInterface
            fun get(): String = lastInsets

            /** The page's theme: dark icons on the bars over a light page, light over a dark one. */
            @JavascriptInterface
            fun lightPage(light: Boolean) {
                activity.runOnUiThread {
                    WindowCompat.getInsetsController(activity.window, activity.window.decorView).apply {
                        isAppearanceLightStatusBars = light
                        isAppearanceLightNavigationBars = light
                    }
                }
            }
        }

    private fun sendInsets(insets: WindowInsetsCompat) {
        val webView = page ?: return
        val density = activity.resources.displayMetrics.density
        val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
        (webView.layoutParams as? ViewGroup.MarginLayoutParams)?.let { params ->
            if (params.bottomMargin != keyboard) {
                params.bottomMargin = keyboard
                webView.layoutParams = params
            }
        }
        val top = bars.top / density
        // Over the keyboard there is no gesture bar to keep clear of.
        val bottom = if (keyboard > 0) 0f else bars.bottom / density
        lastInsets = "$top,$bottom"
        // `data-keyboard` hides the mini player and the tab bar while typing (`index.css`).
        // No `--keyboard`: the WebView itself is already shorter by the keyboard.
        val typing = if (keyboard > 0) "h.dataset.keyboard=''" else "delete h.dataset.keyboard"
        webView.evaluateJavascript(
            "(function(h){var s=h.style;s.setProperty('--safe-top','${top}px');s.setProperty('--safe-bottom','${bottom}px');$typing})(document.documentElement)",
            null,
        )
    }

    /**
     * The system's file picker. Android hands back `content://` addresses, not
     * paths, so the chosen files are copied into the app's cache (`picked/`,
     * emptied at the next pick) and their paths go back: the app then takes
     * them in as it takes files on a computer.
     */
    @Command
    fun pickFiles(invoke: Invoke) {
        val args = invoke.parseArgs(PickArgs::class.java)
        val intent =
            Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(if (args.kind == "picture") "image/*" else "audio/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, args.multiple)
        if (args.kind == "picture") intent.putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png"))
        startActivityForResult(invoke, intent, "picked")
    }

    @ActivityCallback
    private fun picked(invoke: Invoke, result: ActivityResult) {
        val data = result.data
        val uris = mutableListOf<android.net.Uri>()
        if (result.resultCode == Activity.RESULT_OK && data != null) {
            val clip = data.clipData
            if (clip != null) {
                for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri)
            } else {
                data.data?.let { uris.add(it) }
            }
        }
        // Copying may take a while (a whole album): off the main thread.
        kotlin.concurrent.thread(isDaemon = true) {
            val folder = java.io.File(activity.cacheDir, "picked")
            folder.deleteRecursively()
            folder.mkdirs()
            val paths = org.json.JSONArray()
            for (uri in uris) {
                try {
                    val name = safeName(displayName(uri) ?: "file-${System.nanoTime()}")
                    var target = java.io.File(folder, name)
                    var n = 2
                    while (target.exists()) target = java.io.File(folder, "${n++}-$name")
                    activity.contentResolver.openInputStream(uri)?.use { input ->
                        target.outputStream().use { output -> input.copyTo(output) }
                    }
                    if (target.length() > 0) paths.put(target.absolutePath)
                } catch (error: Exception) {
                    // One file that does not open is left out; the rest come in.
                }
            }
            val answer = JSObject()
            answer.put("paths", paths)
            invoke.resolve(answer)
        }
    }

    private fun displayName(uri: android.net.Uri): String? =
        activity.contentResolver
            .query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)
            ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }

    /** A file name with nothing that would step out of the folder. */
    private fun safeName(name: String): String = name.replace(Regex("[/\\\\:*?\"<>|]"), "_").trimStart('.').ifEmpty { "file" }

    /**
     * Puts a finished file into the phone's «Загрузки» (Downloads), where the
     * Files app and the music apps find it. Android 10 and later take it
     * through MediaStore, with no permission to ask; Android 8 and 9 get it in
     * the app's own Downloads folder on the phone's storage.
     */
    @Command
    fun saveToDownloads(invoke: Invoke) {
        val args = invoke.parseArgs(SaveArgs::class.java)
        kotlin.concurrent.thread(isDaemon = true) {
            try {
                val source = java.io.File(args.path)
                val answer = JSObject()
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values =
                        android.content.ContentValues().apply {
                            put(android.provider.MediaStore.Downloads.DISPLAY_NAME, args.name)
                            put(android.provider.MediaStore.Downloads.MIME_TYPE, args.mime)
                            put(android.provider.MediaStore.Downloads.IS_PENDING, 1)
                        }
                    val resolver = activity.contentResolver
                    val uri =
                        resolver.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                            ?: throw java.io.IOException("Downloads refused the file")
                    resolver.openOutputStream(uri)?.use { output -> source.inputStream().use { it.copyTo(output) } }
                    values.clear()
                    values.put(android.provider.MediaStore.Downloads.IS_PENDING, 0)
                    resolver.update(uri, values, null, null)
                    // The name Android settled on (it adds « (1)» when one is taken).
                    val shown =
                        resolver.query(uri, arrayOf(android.provider.MediaStore.Downloads.DISPLAY_NAME), null, null, null)
                            ?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null }
                    answer.put("name", shown ?: args.name)
                } else {
                    val folder = activity.getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS)
                        ?: throw java.io.IOException("no storage for downloads")
                    folder.mkdirs()
                    var target = java.io.File(folder, args.name)
                    var n = 1
                    val dot = args.name.lastIndexOf('.')
                    while (target.exists()) {
                        target =
                            java.io.File(
                                folder,
                                if (dot > 0) "${args.name.substring(0, dot)} (${n++})${args.name.substring(dot)}" else "${args.name} (${n++})",
                            )
                    }
                    source.copyTo(target)
                    answer.put("name", target.name)
                }
                invoke.resolve(answer)
            } catch (error: Exception) {
                invoke.reject("the file could not be saved: ${error.javaClass.simpleName}")
            }
        }
    }

    /**
     * An access token for the person's Google Drive (see [GoogleDrive]):
     * `{token}`, or `{needsConsent: true}` when not interactive and the person
     * has not said yes yet, or `{}` when they said no.
     */
    @Command
    fun driveToken(invoke: Invoke) {
        val interactive = invoke.parseArgs(DriveArgs::class.java).interactive
        activity.runOnUiThread {
            GoogleDrive.quiet(activity) { token, consent, error ->
                val answer = JSObject()
                when {
                    token != null -> {
                        answer.put("token", token)
                        invoke.resolve(answer)
                    }
                    consent != null && interactive -> {
                        val ask = Intent(activity, DriveConsentActivity::class.java).putExtra(DriveConsentActivity.EXTRA_CONSENT, consent)
                        startActivityForResult(invoke, ask, "driveConsented")
                    }
                    consent != null -> {
                        answer.put("needsConsent", true)
                        invoke.resolve(answer)
                    }
                    else -> invoke.reject("Google did not answer: $error")
                }
            }
        }
    }

    @ActivityCallback
    private fun driveConsented(invoke: Invoke, result: ActivityResult) {
        val answer = JSObject()
        if (result.resultCode == Activity.RESULT_OK) {
            GoogleDrive.fromConsent(activity, result.data)?.let { answer.put("token", it) }
        }
        invoke.resolve(answer)
    }

    /** A token Drive refused: Play services makes a new one next time. */
    @Command
    fun driveForget(invoke: Invoke) {
        GoogleDrive.forget(activity, invoke.parseArgs(TokenArgs::class.java).token)
        invoke.resolve()
    }

    /** The phone's name for the other devices' list in «Синхронизация» («Pixel 8»). */
    @Command
    fun deviceName(invoke: Invoke) {
        val maker = Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
        val model = Build.MODEL
        val answer = JSObject()
        answer.put("name", if (model.startsWith(maker, ignoreCase = true)) model else "$maker $model")
        invoke.resolve(answer)
    }

    /** A soundcloud.com page: SoundCloud's own app if it is installed (it claims those links), else the browser. */
    @Command
    fun openUrl(invoke: Invoke) {
        val url = invoke.parseArgs(UrlArgs::class.java).url
        try {
            val view = Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            activity.startActivity(view)
            invoke.resolve()
        } catch (error: android.content.ActivityNotFoundException) {
            invoke.reject("nothing on this phone opens links")
        }
    }

    /** The system's share sheet with a link: a chat, a note, «Copy». */
    @Command
    fun share(invoke: Invoke) {
        val url = invoke.parseArgs(UrlArgs::class.java).url
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, url)
        activity.startActivity(Intent.createChooser(send, null))
        invoke.resolve()
    }

    /** «Back» with nothing left to go back to: home screen, as Android's own apps do; music plays on. */
    /**
     * A light tap under the finger, through the phone's own haptics (as a keyboard's
     * keys feel): no VIBRATE permission, and the system's «touch feedback» switch is kept.
     */
    @Command
    fun haptic(invoke: Invoke) {
        val kind = invoke.parseArgs(HapticArgs::class.java).kind
        val feel =
            when (kind) {
                "tick" -> HapticFeedbackConstants.CLOCK_TICK
                "thud" ->
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM
                    else HapticFeedbackConstants.LONG_PRESS
                else -> HapticFeedbackConstants.VIRTUAL_KEY
            }
        activity.runOnUiThread { page?.performHapticFeedback(feel) }
        invoke.resolve()
    }

    @Command
    fun leave(invoke: Invoke) {
        activity.runOnUiThread { activity.moveTaskToBack(true) }
        invoke.resolve()
    }

    /** The same, while the app already runs. */
    override fun onNewIntent(intent: Intent) {
        linkIn(intent)?.let { emitLink(it) }
    }

    @Command
    fun mediaUpdate(invoke: Invoke) {
        val state = invoke.parseArgs(MediaState::class.java)
        PlaybackService.state = state
        val running = PlaybackService.instance
        if (running != null) {
            running.render()
        } else {
            ContextCompat.startForegroundService(activity, Intent(activity, PlaybackService::class.java))
        }
        invoke.resolve()
    }

    @Command
    fun mediaStop(invoke: Invoke) {
        PlaybackService.state = null
        PlaybackService.instance?.stopSelf()
        invoke.resolve()
    }

    companion object {
        @Volatile
        private var events: Channel? = null

        @Volatile
        private var pendingLink: String? = null

        private val SOUNDCLOUD_LINK = Regex("""https?://(?:[\w-]+\.)*soundcloud\.com/\S+|https?://on\.soundcloud\.com/\S+""")

        /**
         * A SoundCloud link in what the app was handed: a shared piece of text
         * (SoundCloud's own app shares «Listen to … https://on.soundcloud.com/…»)
         * or a link opened straight in Cloudify. Anything else is not ours.
         */
        fun linkIn(intent: Intent?): String? {
            if (intent == null) return null
            val text =
                when (intent.action) {
                    Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)
                    Intent.ACTION_VIEW -> intent.dataString
                    else -> null
                } ?: return null
            return SOUNDCLOUD_LINK.find(text)?.value?.trimEnd('.', ',', ')', '»', '"')
        }

        private fun emitLink(url: String) {
            val channel = events
            if (channel == null) {
                pendingLink = url
                return
            }
            val event = JSObject()
            event.put("action", "link")
            event.put("url", url)
            channel.send(event)
        }

        /** A press on the lock screen, the notification or a headset, back to the app. */
        fun emit(action: String, positionMs: Long? = null) {
            val event = JSObject()
            event.put("action", action)
            if (positionMs != null) event.put("positionMs", positionMs)
            events?.send(event)
        }
    }
}
