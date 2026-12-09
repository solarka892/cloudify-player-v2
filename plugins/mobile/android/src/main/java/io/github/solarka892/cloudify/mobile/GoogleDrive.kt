package io.github.solarka892.cloudify.mobile

import android.app.Activity
import android.app.PendingIntent
import android.content.Intent
import android.os.Build
import android.os.Bundle
import com.google.android.gms.auth.GoogleAuthUtil
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope

/**
 * Google Drive access for «Синхронизация» on a phone: an access token for the
 * person's Drive, asked of Google Play services. Nothing is kept here — Play
 * services remembers the person's yes and hands out fresh tokens; the app's
 * Rust uses each one only for www.googleapis.com, and never stores it.
 *
 * The app is recognised by Google by its package name and signing key (an
 * Android OAuth client in the owner's Google Cloud project): there is no
 * client id or secret in the code.
 */
object GoogleDrive {
    /** The whole Drive: the shared folder is made by Google Drive for desktop, not by Cloudify. */
    private const val SCOPE = "https://www.googleapis.com/auth/drive"

    private fun request(): AuthorizationRequest = AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(SCOPE))).build()

    /**
     * A token without asking the person: `token` when the yes was given before,
     * else the consent screen to show (`consent`), else why not (`error`).
     */
    fun quiet(activity: Activity, done: (token: String?, consent: PendingIntent?, error: String?) -> Unit) {
        Identity.getAuthorizationClient(activity)
            .authorize(request())
            .addOnSuccessListener { result: AuthorizationResult ->
                if (result.hasResolution()) {
                    done(null, result.pendingIntent, null)
                } else {
                    done(result.accessToken, null, if (result.accessToken == null) "no token" else null)
                }
            }
            .addOnFailureListener { error -> done(null, null, error.javaClass.simpleName + ": " + (error.message ?: "")) }
    }

    /** The token from the consent screen's answer. */
    fun fromConsent(activity: Activity, data: Intent?): String? =
        try {
            Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data).accessToken
        } catch (error: Exception) {
            null
        }

    /** A token Drive refused (it expired or was revoked): Play services forgets it and makes a new one. */
    fun forget(activity: Activity, token: String) {
        // A blocking call: off the main thread.
        kotlin.concurrent.thread(isDaemon = true) {
            try {
                GoogleAuthUtil.clearToken(activity.applicationContext, token)
            } catch (error: Exception) {
                // Already gone: the next token is fresh either way.
            }
        }
    }
}

/**
 * Shows Google's consent screen (a PendingIntent, which the plugin cannot
 * start for a result itself) and hands its answer back as this activity's
 * result. Invisible itself.
 */
class DriveConsentActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        val consent =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(EXTRA_CONSENT, PendingIntent::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(EXTRA_CONSENT)
            }
        if (consent == null) {
            setResult(RESULT_CANCELED)
            finish()
            return
        }
        @Suppress("DEPRECATION")
        startIntentSenderForResult(consent.intentSender, ASK, null, 0, 0, 0)
    }

    @Deprecated("Activity result API is not available on plain Activity")
    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == ASK) {
            setResult(resultCode, data)
            finish()
        }
    }

    companion object {
        const val EXTRA_CONSENT = "consent"
        private const val ASK = 1
    }
}
