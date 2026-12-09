package io.github.solarka892.cloudify.mobile

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.media.AudioAttributesCompat
import androidx.media.AudioFocusRequestCompat
import androidx.media.AudioManagerCompat
import androidx.media.app.NotificationCompat.MediaStyle
import androidx.media.session.MediaButtonReceiver
import java.net.URL
import kotlin.concurrent.thread

/**
 * Keeps the app alive while music plays with the screen off, and owns the
 * controls on the lock screen, in the notification and on headsets. It plays
 * nothing itself — the app's window does; every press goes back to it through
 * the plugin. It stays in the foreground until the app says there is nothing
 * left to play (`mediaStop`).
 */
class PlaybackService : Service() {
    private lateinit var session: MediaSessionCompat
    private val main = Handler(Looper.getMainLooper())
    private var coverUrl: String? = null
    private var cover: Bitmap? = null
    private var foreground = false

    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private var focus: AudioFocusRequestCompat? = null

    /** Paused by a call or another app for a while: play on when it gives the sound back. */
    private var resumeOnGain = false

    /**
     * Sound comes back to us, or goes away. A call or a voice message takes it
     * for a while; another player takes it for good. A short beep (a
     * navigator) is left to the system, which turns us down on its own.
     */
    private val focusChange =
        AudioManager.OnAudioFocusChangeListener { change ->
            when (change) {
                AudioManager.AUDIOFOCUS_LOSS -> {
                    resumeOnGain = false
                    abandonFocus()
                    MobilePlugin.emit("pause")
                }
                AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                    if (state?.playing == true) {
                        resumeOnGain = true
                        MobilePlugin.emit("pause")
                    }
                }
                AudioManager.AUDIOFOCUS_GAIN -> {
                    if (resumeOnGain) {
                        resumeOnGain = false
                        MobilePlugin.emit("play")
                    }
                }
            }
        }

    /** Headphones pulled out or Bluetooth gone: pause before the speaker starts playing aloud. */
    private val noisy =
        object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                if (intent.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY && state?.playing == true) {
                    MobilePlugin.emit("pause")
                }
            }
        }
    private var listeningForNoisy = false

    override fun onCreate() {
        super.onCreate()
        instance = this
        session = MediaSessionCompat(this, "Cloudify")
        session.setCallback(
            object : MediaSessionCompat.Callback() {
                override fun onPlay() = MobilePlugin.emit("play")

                override fun onPause() = MobilePlugin.emit("pause")

                override fun onSkipToNext() = MobilePlugin.emit("next")

                override fun onSkipToPrevious() = MobilePlugin.emit("previous")

                override fun onStop() = MobilePlugin.emit("stop")

                override fun onSeekTo(pos: Long) = MobilePlugin.emit("seek", pos)
            },
        )
        session.isActive = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        MediaButtonReceiver.handleIntent(session, intent)
        render()
        return START_NOT_STICKY
    }

    /** Shows the current state; the first time, steps into the foreground with it. */
    fun render() {
        val current = state
        if (current == null) {
            stopSelf()
            return
        }
        followPlaying(current.playing)
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL, current.channelName, NotificationManager.IMPORTANCE_LOW),
            )
        }
        session.setMetadata(
            MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, current.title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, current.artist)
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, current.durationMs)
                .putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, if (coverUrl == current.artwork) cover else null)
                .build(),
        )
        var actions = PlaybackStateCompat.ACTION_PLAY_PAUSE or PlaybackStateCompat.ACTION_PLAY or
            PlaybackStateCompat.ACTION_PAUSE or PlaybackStateCompat.ACTION_SEEK_TO or PlaybackStateCompat.ACTION_STOP
        if (current.hasPrevious) actions = actions or PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
        if (current.hasNext) actions = actions or PlaybackStateCompat.ACTION_SKIP_TO_NEXT
        session.setPlaybackState(
            PlaybackStateCompat.Builder()
                .setActions(actions)
                .setState(
                    if (current.playing) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED,
                    current.positionMs,
                    if (current.playing) 1f else 0f,
                )
                .build(),
        )

        val toggle =
            if (current.playing) {
                NotificationCompat.Action(
                    android.R.drawable.ic_media_pause,
                    current.pauseWord,
                    MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_PAUSE),
                )
            } else {
                NotificationCompat.Action(
                    android.R.drawable.ic_media_play,
                    current.playWord,
                    MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_PLAY),
                )
            }
        val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
            PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        }
        val notification =
            NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(current.title)
                .setContentText(current.artist)
                .setLargeIcon(if (coverUrl == current.artwork) cover else null)
                .setContentIntent(open)
                .setOngoing(current.playing)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setSilent(true)
                .addAction(
                    android.R.drawable.ic_media_previous,
                    current.previousWord,
                    MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS),
                )
                .addAction(toggle)
                .addAction(
                    android.R.drawable.ic_media_next,
                    current.nextWord,
                    MediaButtonReceiver.buildMediaButtonPendingIntent(this, PlaybackStateCompat.ACTION_SKIP_TO_NEXT),
                )
                .setStyle(
                    MediaStyle()
                        .setMediaSession(session.sessionToken)
                        .setShowActionsInCompactView(0, 1, 2),
                )
                .build()

        if (!foreground) {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION,
                notification,
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0,
            )
            foreground = true
        } else {
            manager.notify(NOTIFICATION, notification)
        }
        fetchCover(current.artwork)
    }

    /** The cover, fetched once per track off the main thread; the notification is drawn again with it. */
    private fun fetchCover(url: String?) {
        if (url == coverUrl) return
        coverUrl = url
        cover = null
        if (url == null) return
        thread(isDaemon = true) {
            val bitmap =
                try {
                    URL(url).openStream().use { BitmapFactory.decodeStream(it) }
                } catch (error: Exception) {
                    null
                }
            main.post {
                if (coverUrl == url && bitmap != null) {
                    cover = bitmap
                    render()
                }
            }
        }
    }

    /** While music plays, hold the sound and listen for unplugged headphones; on pause, let both go. */
    private fun followPlaying(playing: Boolean) {
        if (playing) {
            resumeOnGain = false
            if (focus == null) {
                val request =
                    AudioFocusRequestCompat.Builder(AudioManagerCompat.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(
                            AudioAttributesCompat.Builder()
                                .setUsage(AudioAttributesCompat.USAGE_MEDIA)
                                .setContentType(AudioAttributesCompat.CONTENT_TYPE_MUSIC)
                                .build(),
                        )
                        .setOnAudioFocusChangeListener(focusChange)
                        .setWillPauseWhenDucked(false)
                        .build()
                if (AudioManagerCompat.requestAudioFocus(audio, request) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
                    focus = request
                }
            }
            if (!listeningForNoisy) {
                ContextCompat.registerReceiver(
                    this,
                    noisy,
                    IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),
                    ContextCompat.RECEIVER_NOT_EXPORTED,
                )
                listeningForNoisy = true
            }
        } else {
            // Paused by a call: keep the focus, so the sound comes back to us after it.
            if (!resumeOnGain) abandonFocus()
            stopNoisy()
        }
    }

    private fun abandonFocus() {
        focus?.let { AudioManagerCompat.abandonAudioFocusRequest(audio, it) }
        focus = null
    }

    private fun stopNoisy() {
        if (listeningForNoisy) {
            unregisterReceiver(noisy)
            listeningForNoisy = false
        }
    }

    override fun onDestroy() {
        abandonFocus()
        stopNoisy()
        instance = null
        session.isActive = false
        session.release()
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL = "playback"
        private const val NOTIFICATION = 1

        /** What to show; set by the plugin before it starts or wakes the service. */
        @Volatile
        var state: MediaState? = null

        @Volatile
        var instance: PlaybackService? = null
    }
}
