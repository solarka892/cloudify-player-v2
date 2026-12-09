package io.github.solarka892.cloudify.mobile

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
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
