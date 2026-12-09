package io.github.solarka892.cloudify.mobile

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * Sign-in on SoundCloud's own page, in a plain WebView of its own (Tauri
 * opens no second window on a phone). Once the site has set its
 * `oauth_token` cookie — HttpOnly, so only Android's cookie manager sees it —
 * the value goes back to the plugin and the activity closes. Cookies are
 * cleared before and after, so nothing of the session stays behind and
 * switching accounts works. The page has no way into the app.
 */
class SignInActivity : Activity() {
    private lateinit var web: WebView
    private val ticks = Handler(Looper.getMainLooper())
    private var done = false

    private val look = object : Runnable {
        override fun run() {
            val token = findToken()
            if (token != null) finishWith(token) else ticks.postDelayed(this, POLL_MS)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val cookies = CookieManager.getInstance()
        cookies.removeAllCookies(null)
        cookies.setAcceptCookie(true)
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        // An embedded WebView announces itself with "; wv", which sign-in pages hold against it.
        web.settings.userAgentString = web.settings.userAgentString.replace("; wv", "")
        web.webViewClient = WebViewClient()
        cookies.setAcceptThirdPartyCookies(web, true)
        setContentClearOfBars(web)
        web.loadUrl(SIGN_IN_PAGE)
        ticks.postDelayed(look, POLL_MS)
    }

    /** The session cookie, from whichever SoundCloud host set it. */
    private fun findToken(): String? {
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

    private fun finishWith(token: String?) {
        if (done) return
        done = true
        ticks.removeCallbacks(look)
        CookieManager.getInstance().removeAllCookies(null)
        val result = Intent()
        if (token != null) result.putExtra(EXTRA_TOKEN, token)
        setResult(if (token != null) RESULT_OK else RESULT_CANCELED, result)
        finish()
    }

    @Suppress("OVERRIDE_DEPRECATION", "DEPRECATION")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else finishWith(null)
    }

    override fun onDestroy() {
        ticks.removeCallbacks(look)
        if (!done) {
            done = true
            CookieManager.getInstance().removeAllCookies(null)
        }
        web.destroy()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_TOKEN = "token"
        private const val SIGN_IN_PAGE = "https://soundcloud.com/signin"
        private const val COOKIE = "oauth_token"

        // A phone is sent to m.soundcloud.com, where the cookie is set for that host only: ask it first.
        private val HOSTS = listOf("https://m.soundcloud.com", "https://soundcloud.com")
        private const val POLL_MS = 600L
    }
}
