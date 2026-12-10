package io.github.solarka892.cloudify.mobile

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout

/**
 * Sign-in on SoundCloud's own page, in a plain WebView of its own (Tauri
 * opens no second window on a phone). Once the site has set an `oauth_token`
 * cookie the app was not handed before — HttpOnly, so only Android's cookie
 * manager sees it — the value goes back to the plugin and the activity
 * closes. The cookies stay ([WebSession]), so the account is remembered;
 * only a key the app found dead is dropped. «Войти через Google» opens a
 * window of its own, shown over the page until it closes itself. The page
 * has no way into the app.
 */
class SignInActivity : Activity() {
    private lateinit var stack: FrameLayout
    private lateinit var web: WebView

    /** A window a page opened (Google's sign-in), shown over the page until it closes. */
    private var popup: WebView? = null
    private val ticks = Handler(Looper.getMainLooper())
    private var done = false
    private var checkedStale = false

    private val look =
        object : Runnable {
            override fun run() {
                val token = WebSession.fresh(this@SignInActivity)
                if (token != null) finishWith(token) else ticks.postDelayed(this, POLL_MS)
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        stack = FrameLayout(this)
        web = WebView(this)
        dress(web)
        web.webViewClient =
            object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) = checkStale()
            }
        stack.addView(web, fill())
        setContentClearOfBars(stack)
        web.loadUrl(SIGN_IN_PAGE)
        ticks.postDelayed(look, POLL_MS)
    }

    private fun fill() =
        FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)

    private fun dress(view: WebView) {
        WebSession.dress(view)
        view.settings.setSupportMultipleWindows(true)
        view.settings.javaScriptCanOpenWindowsAutomatically = true
        view.webChromeClient = windows
    }

    private val windows =
        object : WebChromeClient() {
            override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
                closePopup()
                val child = WebView(this@SignInActivity)
                dress(child)
                child.webViewClient = WebViewClient()
                stack.addView(child, fill())
                popup = child
                (resultMsg.obj as WebView.WebViewTransport).webView = child
                resultMsg.sendToTarget()
                return true
            }

            override fun onCloseWindow(window: WebView) {
                if (window === popup) closePopup()
            }
        }

    private fun closePopup() {
        val child = popup ?: return
        popup = null
        stack.removeView(child)
        child.destroy()
    }

    // The page is up and still holds the key the app already found dead: SoundCloud did not
    // renew it, so it goes, and the page asks for the account (remembered by Google or
    // SoundCloud itself).
    private fun checkStale() {
        if (checkedStale) return
        checkedStale = true
        ticks.postDelayed({
            if (!done && WebSession.stale(this)) WebSession.dropToken { if (!done) web.loadUrl(SIGN_IN_PAGE) }
        }, STALE_WAIT_MS)
    }

    private fun finishWith(token: String?) {
        if (done) return
        done = true
        ticks.removeCallbacksAndMessages(null)
        if (token != null) WebSession.handed(this, token)
        val result = Intent()
        if (token != null) result.putExtra(EXTRA_TOKEN, token)
        setResult(if (token != null) RESULT_OK else RESULT_CANCELED, result)
        finish()
    }

    @Suppress("OVERRIDE_DEPRECATION", "DEPRECATION")
    override fun onBackPressed() {
        val child = popup
        when {
            child != null && child.canGoBack() -> child.goBack()
            child != null -> closePopup()
            web.canGoBack() -> web.goBack()
            else -> finishWith(null)
        }
    }

    override fun onDestroy() {
        ticks.removeCallbacksAndMessages(null)
        done = true
        closePopup()
        web.destroy()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_TOKEN = "token"
        private const val SIGN_IN_PAGE = "https://soundcloud.com/signin"
        private const val POLL_MS = 600L
        private const val STALE_WAIT_MS = 4_000L
    }
}
