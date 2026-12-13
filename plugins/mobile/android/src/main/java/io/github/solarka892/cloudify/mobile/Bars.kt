package io.github.solarka892.cloudify.mobile

import android.app.Activity
import android.graphics.Color
import android.view.View
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Android 15 and newer draw every screen under the status bar and the gesture
 * bar. A page of someone else's (SoundCloud's sign-in, DataDome's check)
 * knows nothing of that, so it is put in a frame that keeps clear of the
 * bars, the camera's cut-out and the keyboard, on a dark ground with light icons.
 */
internal fun Activity.setContentClearOfBars(content: View) {
    val frame = FrameLayout(this).apply { setBackgroundColor(Color.rgb(18, 18, 18)) }
    frame.addView(
        content,
        FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT),
    )
    ViewCompat.setOnApplyWindowInsetsListener(frame) { view, insets ->
        val clear =
            insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime(),
            )
        view.setPadding(clear.left, clear.top, clear.right, clear.bottom)
        WindowInsetsCompat.CONSUMED
    }
    setContentView(frame)
    WindowCompat.getInsetsController(window, window.decorView).apply {
        isAppearanceLightStatusBars = false
        isAppearanceLightNavigationBars = false
    }
}
