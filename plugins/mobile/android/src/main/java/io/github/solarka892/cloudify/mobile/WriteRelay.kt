package io.github.solarka892.cloudify.mobile

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/**
 * Likes, follows, reposts, comments and playlist edits, sent from a WebView on
 * soundcloud.com that is never shown — the phone's twin of the desktop's
 * hidden relay window (`src-tauri/src/write_relay.rs`).
 *
 * DataDome, SoundCloud's bot filter, scores how a program opens its encrypted
 * connection and refuses some writes the app's Rust sends; a real browser
 * engine on soundcloud.com, carrying DataDome's own cookie, gets through.
 * When DataDome still asks for its check, [RelayCheckActivity] shows it, and
 * the write is tried once more after it is passed.
 *
 * The page has no way into the app: no JavaScript interface is added, and
 * answers are read back by polling a value the injected script left in the
 * page. The token goes into the script only for the `Authorization` header of
 * a request to api-v2.soundcloud.com, which the script checks first.
 *
 * Everything here runs on the main thread; [send] is called from any thread
 * and answers through [done].
 */
class WriteRelay(private val activity: Activity) {
    private val main = Handler(Looper.getMainLooper())
    private var web: WebView? = null
    private var loaded = false
    private var nextId = 1L
    private var lastWrite = 0L

    /** One write at a time: a DataDome check holds the rest back. */
    private val waiting = ArrayDeque<Job>()
    private var busy = false

    class Job(val method: String, val url: String, val authorization: String, val body: String, val done: (JSONObject) -> Unit)

    fun send(job: Job) {
        main.post {
            if (!job.url.startsWith(API)) {
                job.done(notSent("not a SoundCloud API URL"))
                return@post
            }
            waiting.addLast(job)
            next()
        }
    }

    private fun next() {
        if (busy) return
        val job = waiting.removeFirstOrNull() ?: return
        busy = true
        carry(job, checked = false) { answer ->
            // What came back, never what went out: no token, no body.
            Log.i(
                TAG,
                "${job.method} ${job.url.substringBefore('?').removePrefix(API)} -> " +
                    (answer.optString("notSent").ifEmpty { null }?.let { "not sent: $it" }
                        ?: "${answer.optInt("status")} datadome=${answer.optBoolean("datadome")}"),
            )
            job.done(answer)
            busy = false
            closeWhenIdle()
            next()
        }
    }

    private fun carry(job: Job, checked: Boolean, finish: (JSONObject) -> Unit) {
        page { ready ->
            if (!ready) {
                finish(notSent("soundcloud.com did not load"))
                return@page
            }
            fetch(job) { answer ->
                val refusedByDataDome = answer.optInt("status") == 403 && answer.optBoolean("datadome")
                if (!refusedByDataDome || checked) {
                    finish(answer)
                    return@fetch
                }
                // DataDome wants its check: let the person pass it, then try once more.
                RelayCheckActivity.show(activity, captchaUrl(answer.optString("body"))) { passed ->
                    if (!passed) {
                        finish(answer)
                    } else {
                        // A fresh page carries the new cookie.
                        drop()
                        carry(job, checked = true, finish)
                    }
                }
            }
        }
    }

    /** The hidden page, opened and loaded if it is not yet. */
    @SuppressLint("SetJavaScriptEnabled")
    private fun page(then: (Boolean) -> Unit) {
        val current = web
        if (current != null && loaded) {
            then(true)
            return
        }
        val view = current ?: WebView(activity).also { view ->
            view.settings.javaScriptEnabled = true
            view.settings.domStorageEnabled = true
            // An embedded WebView announces itself with "; wv", which DataDome holds against it.
            view.settings.userAgentString = view.settings.userAgentString.replace("; wv", "")
            view.webViewClient = WebViewClient()
            CookieManager.getInstance().setAcceptThirdPartyCookies(view, true)
            web = view
            view.loadUrl(PAGE)
        }
        val started = System.currentTimeMillis()
        val look =
            object : Runnable {
                override fun run() {
                    view.evaluateJavascript(
                        "document.readyState !== 'loading' && location.origin === 'https://soundcloud.com'",
                    ) { value ->
                        when {
                            value == "true" -> {
                                loaded = true
                                then(true)
                            }
                            System.currentTimeMillis() - started > LOAD_TIMEOUT_MS -> {
                                drop()
                                then(false)
                            }
                            else -> main.postDelayed(this, POLL_MS * 3)
                        }
                    }
                }
            }
        main.post(look)
    }

    /** Sends `job` from the page and waits for SoundCloud's answer. */
    private fun fetch(job: Job, then: (JSONObject) -> Unit) {
        val view = web ?: return then(notSent("the page is gone"))
        val id = nextId++
        view.evaluateJavascript(script(id, job), null)
        val take =
            "(() => { const box = window.__cloudifyWrites; const value = box && box[$id]; " +
                "if (value !== undefined) delete box[$id]; return value === undefined ? null : value; })()"
        val started = System.currentTimeMillis()
        val look =
            object : Runnable {
                override fun run() {
                    val page = web ?: return then(notSent("the page is gone"))
                    page.evaluateJavascript(take) { value ->
                        // The page hands back a JSON string, which comes JSON-encoded once more.
                        val text = decodeString(value)
                        when {
                            text != null -> then(readAnswer(text))
                            System.currentTimeMillis() - started > SEND_TIMEOUT_MS ->
                                // It may have gone out: sending it again the old way could post a
                                // comment twice. SoundCloud's silence is the answer.
                                then(JSONObject().put("status", 504).put("datadome", false).put("body", "no answer through the hidden page"))
                            else -> main.postDelayed(this, POLL_MS)
                        }
                    }
                }
            }
        main.postDelayed(look, POLL_MS)
    }

    /** The page goes after a while without writes, to give its memory back. */
    private fun closeWhenIdle() {
        val mark = ++lastWrite
        main.postDelayed({ if (lastWrite == mark && !busy) drop() }, IDLE_MS)
    }

    private fun drop() {
        web?.destroy()
        web = null
        loaded = false
    }

    companion object {
        private const val TAG = "CloudifyRelay"
        private const val PAGE = "https://soundcloud.com/"
        private const val API = "https://api-v2.soundcloud.com/"
        private const val LOAD_TIMEOUT_MS = 25_000L
        private const val SEND_TIMEOUT_MS = 30_000L
        private const val IDLE_MS = 5 * 60_000L
        private const val POLL_MS = 120L

        fun notSent(why: String): JSONObject = JSONObject().put("notSent", why)

        private fun quote(value: String): String = JSONObject.quote(value)

        /**
         * The script that sends one write from soundcloud.com and leaves the
         * answer, as a JSON string, in `window.__cloudifyWrites[id]`. Every
         * value goes in as a JSON literal, so nothing in it can end a string early.
         */
        fun script(id: Long, job: Job): String =
            """
            (() => {
              const box = (window.__cloudifyWrites = window.__cloudifyWrites || {});
              const done = (value) => { box[$id] = JSON.stringify(value); };
              const url = ${quote(job.url)};
              if (location.origin !== "https://soundcloud.com" || !url.startsWith("$API")) {
                done({ notSent: "not on soundcloud.com: " + location.origin });
                return;
              }
              const headers = {
                Accept: "application/json",
                "Content-Type": "application/json",
                Authorization: ${quote(job.authorization)},
              };
              const cookie = document.cookie.split("; ").find((part) => part.startsWith("datadome="));
              if (cookie) headers["X-Datadome-ClientId"] = cookie.slice("datadome=".length);
              fetch(url, { method: ${quote(job.method)}, headers, body: ${quote(job.body)}, credentials: "include", mode: "cors" })
                .then(async (response) => {
                  const text = await response.text();
                  const datadome =
                    response.headers.has("x-datadome") ||
                    (response.status === 403 && /captcha-delivery|datadome/i.test(text));
                  done({ status: response.status, datadome, body: text });
                })
                .catch((error) => done({ notSent: String(error) }));
            })();
            """.trimIndent()

        /** `evaluateJavascript`'s value: `null`, or a JSON string literal. */
        fun decodeString(value: String?): String? {
            if (value == null || value == "null" || !value.startsWith("\"")) return null
            return try {
                JSONObject("{\"v\":$value}").getString("v")
            } catch (error: Exception) {
                null
            }
        }

        fun readAnswer(text: String): JSONObject =
            try {
                JSONObject(text)
            } catch (error: Exception) {
                notSent("an answer the app cannot read")
            }

        /** DataDome's check page, from its refusal (`{"url": "https://geo.captcha-delivery.com/…"}`); only its own host. */
        fun captchaUrl(body: String): String? {
            val url =
                try {
                    JSONObject(body).getString("url")
                } catch (error: Exception) {
                    return null
                }
            val parsed = android.net.Uri.parse(url)
            val host = parsed.host ?: return null
            val trusted = parsed.scheme == "https" && (host == "captcha-delivery.com" || host.endsWith(".captcha-delivery.com"))
            return if (trusted) url else null
        }
    }
}

/**
 * DataDome's check, shown full-screen over the app. It opens soundcloud.com
 * (whose own DataDome script brings the check up) or the check's own page, and
 * closes once DataDome's cookie changed — the check was passed — or when the
 * person goes back.
 */
class RelayCheckActivity : Activity() {
    private lateinit var web: WebView
    private val ticks = Handler(Looper.getMainLooper())
    private var before: String? = null
    private var finished = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: android.os.Bundle?) {
        super.onCreate(savedInstanceState)
        before = datadomeCookie()
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.userAgentString = web.settings.userAgentString.replace("; wv", "")
        web.webViewClient = WebViewClient()
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        setContentClearOfBars(web)
        web.loadUrl(intent.getStringExtra(EXTRA_URL) ?: "https://soundcloud.com/")
        ticks.postDelayed(look, 700)
    }

    private val look =
        object : Runnable {
            override fun run() {
                val now = datadomeCookie()
                if (now != null && now != before) {
                    // Gives DataDome a moment to finish with its page.
                    ticks.postDelayed({ end(true) }, 800)
                } else {
                    ticks.postDelayed(this, 700)
                }
            }
        }

    private fun end(passed: Boolean) {
        if (finished) return
        finished = true
        ticks.removeCallbacksAndMessages(null)
        val callback = pending
        pending = null
        callback?.invoke(passed)
        finish()
    }

    @Suppress("OVERRIDE_DEPRECATION", "DEPRECATION")
    override fun onBackPressed() = end(datadomeCookie().let { it != null && it != before })

    override fun onDestroy() {
        end(false)
        web.destroy()
        super.onDestroy()
    }

    companion object {
        private const val EXTRA_URL = "url"

        @Volatile
        private var pending: ((Boolean) -> Unit)? = null

        fun show(activity: Activity, captcha: String?, then: (Boolean) -> Unit) {
            pending = then
            val intent = Intent(activity, RelayCheckActivity::class.java)
            if (captcha != null) intent.putExtra(EXTRA_URL, captcha)
            activity.startActivity(intent)
        }

        private fun datadomeCookie(): String? {
            val header = CookieManager.getInstance().getCookie("https://soundcloud.com") ?: return null
            for (part in header.split(";")) {
                val pair = part.trim().split("=", limit = 2)
                if (pair.size == 2 && pair[0] == "datadome") return pair[1]
            }
            return null
        }
    }
}
