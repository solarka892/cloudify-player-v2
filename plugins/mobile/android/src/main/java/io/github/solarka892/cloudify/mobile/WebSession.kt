package io.github.solarka892.cloudify.mobile

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import java.security.MessageDigest

/**
 * The session SoundCloud's page keeps in the app's (persistent) cookie store:
 * the account is remembered between sign-ins, as in a browser, and so is
 * DataDome's cookie the write relay leans on. Which `oauth_token` the app was
 * last handed is kept only as a hash, so a dead one is never handed back.
 */
internal object WebSession {
    private const val COOKIE = "oauth_token"
    private const val PREFS = "cloudify.signin"
    private const val HANDED = "handed"

    // A phone is sent to m.soundcloud.com, where the cookie is set for that host only: ask it first.
    private val HOSTS = listOf("https://m.soundcloud.com", "https://soundcloud.com")

    private fun hash(value: String): String =
        MessageDigest.getInstance("SHA-256").digest(value.toByteArray()).joinToString("") { "%02x".format(it) }

    private fun last(context: Context): String? =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(HANDED, null)

    fun handed(context: Context, token: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(HANDED, hash(token)).apply()
    }

    /** The session cookie, from whichever SoundCloud host set it. */
    private fun current(): String? {
        val cookies = CookieManager.getInstance()
        for (host in HOSTS) {
            val header = cookies.getCookie(host) ?: continue
            for (part in header.split(";")) {
                val pair = part.trim().split("=", limit = 2)
                if (pair.size == 2 && pair[0] == COOKIE && pair[1].isNotBlank()) return pair[1]
            }
        }
        return null
    }

    /** The session cookie, if there is one the app was not handed before. */
    fun fresh(context: Context): String? = current()?.takeIf { hash(it) != last(context) }

    /** Whether the cookie there now is the one the app was handed (and so, here, a dead one). */
    fun stale(context: Context): Boolean = current()?.let { hash(it) == last(context) } ?: false

    /** Drops only the session cookie; the rest (the account's other cookies, DataDome's) stays. */
    fun dropToken(then: () -> Unit) {
        val cookies = CookieManager.getInstance()
        for (host in HOSTS) {
            val bare = host.removePrefix("https://")
            cookies.setCookie(host, "$COOKIE=; Max-Age=0; Path=/")
            cookies.setCookie(host, "$COOKIE=; Max-Age=0; Path=/; Domain=.$bare")
        }
        cookies.setCookie("https://soundcloud.com", "$COOKIE=; Max-Age=0; Path=/; Domain=.soundcloud.com")
        cookies.flush()
        then()
    }

    /**
     * Sign-in pages (Google's above all) turn away a WebView that says it is one:
     * "; wv" and the old "Version/4.0" go, and it reads as Chrome.
     */
    @SuppressLint("SetJavaScriptEnabled")
    fun dress(web: WebView) {
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.userAgentString =
            web.settings.userAgentString.replace("; wv", "").replace(Regex("Version/\\d+\\.\\d+ "), "")
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
    }
}

/**
 * No window: soundcloud.com opened out of sight, in case its own page renews a
 * session the app's key fell out of. A fresh `oauth_token` within a few
 * seconds, or nothing. Runs on the main thread.
 */
internal class SilentSignIn private constructor(private val context: Context, private val done: (String?) -> Unit) {
    private val ticks = Handler(Looper.getMainLooper())
    private var web: WebView? = null
    private val started = System.currentTimeMillis()

    private val look =
        object : Runnable {
            override fun run() {
                val token = WebSession.fresh(context)
                when {
                    token != null -> finish(token)
                    System.currentTimeMillis() - started > LIMIT_MS -> finish(null)
                    else -> ticks.postDelayed(this, POLL_MS)
                }
            }
        }

    private fun start() {
        val view = WebView(context)
        WebSession.dress(view)
        view.webViewClient = WebViewClient()
        web = view
        view.loadUrl(PAGE)
        ticks.postDelayed(look, POLL_MS)
    }

    private fun finish(token: String?) {
        val view = web ?: return
        web = null
        ticks.removeCallbacks(look)
        view.stopLoading()
        view.destroy()
        if (token != null) WebSession.handed(context, token)
        running = null
        done(token)
    }

    companion object {
        private const val PAGE = "https://soundcloud.com/discover"
        private const val POLL_MS = 700L
        private const val LIMIT_MS = 12_000L
        private var running: SilentSignIn? = null

        /** Call on the main thread. A second ask while one runs is answered `null` at once. */
        fun start(context: Context, done: (String?) -> Unit) {
            if (running != null) return done(null)
            val job = SilentSignIn(context.applicationContext, done)
            running = job
            job.start()
        }
    }
}
