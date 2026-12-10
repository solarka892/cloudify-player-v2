import { call } from "@/api/invoke";
import type { BrowserId, Me, SessionState, SignInWays } from "@/api/types";

/** Who is signed in. Reads the keychain once per run, then checks the token with SoundCloud. */
export function session(): Promise<SessionState> {
  return call<SessionState>("session");
}

/**
 * Opens SoundCloud's own sign-in page in a separate window, titled `title`
 * (in the interface's language), and waits. `null` when the person closed the
 * window without signing in.
 */
export function signInWithWindow(title: string): Promise<Me | null> {
  return call<Me | null>("sign_in_with_window", { title });
}

/**
 * The key fell out: on an iPhone SoundCloud's own page is asked, out of sight, for a
 * renewed session. `null` when it has none (and always elsewhere, for now).
 */
export function signInSilently(): Promise<Me | null> {
  return call<Me | null>("sign_in_silently");
}

/** The fallback: an `oauth_token` copied from soundcloud.com by hand. */
export function signInWithToken(token: string): Promise<Me> {
  return call<Me>("sign_in_with_token", { token });
}

/** Which browsers are here and what each can do for sign-in. Reads no cookie. */
export function signInWays(): Promise<SignInWays> {
  return call<SignInWays>("sign_in_ways");
}

/**
 * Signs in with the session of `browser`: at once when it is signed in to
 * soundcloud.com already, else after opening the sign-in page in it and
 * waiting. `null` when the wait was called off or ran out (ten minutes).
 */
export function signInWithBrowser(browser: BrowserId): Promise<Me | null> {
  return call<Me | null>("sign_in_with_browser", { browser });
}

/** Calls off a sign-in through the browser that is waiting. */
export function stopBrowserSignIn(): Promise<void> {
  return call<void>("stop_browser_sign_in");
}

/** System Settings → Privacy & Security → Full Disk Access (macOS). */
export function openDiskAccessSettings(): Promise<void> {
  return call<void>("open_disk_access_settings");
}

export function signOut(): Promise<void> {
  return call<void>("sign_out");
}
