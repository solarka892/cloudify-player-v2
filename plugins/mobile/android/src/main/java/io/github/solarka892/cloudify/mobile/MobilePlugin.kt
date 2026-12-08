package io.github.solarka892.cloudify.mobile

import android.app.Activity
import android.content.Intent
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

        /** A press on the lock screen, the notification or a headset, back to the app. */
        fun emit(action: String, positionMs: Long? = null) {
            val event = JSObject()
            event.put("action", action)
            if (positionMs != null) event.put("positionMs", positionMs)
            events?.send(event)
        }
    }
}
