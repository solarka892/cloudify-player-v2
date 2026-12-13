# The same on Android (and the desktop)

The desktop's share of this list was done on 2026-12-11 (branch
`feat/desktop-parity`): the compact «…», speed with pitch, the guest, Google in
the sign-in window, the window that remembers the account, the quiet renewal
(a hidden window) and the quieter page. What is left below is Android's.

What the iPhone app has and the others do not yet. Shared page code reaches
Android when `feat/ios` is merged into it; this list is for what each side does
natively, and for page changes made on the iPhone first.

- [ ] **Haptics (Вибрация).** The page calls `navigator.vibrate`
  (`src/ui/haptics.ts`): Android's manifest needs
  `<uses-permission android:name="android.permission.VIBRATE" />`, then check on
  a phone that the taps are felt and the switch in Settings → Look turns them off.
  Nicer still: `View.performHapticFeedback` from the plugin, like the iPhone's
  Taptic Engine.
- [ ] **A compact «…» in «Сейчас играет».** On the iPhone (`compact` in
  `FullPlayer.tsx`): speed and the sleep timer are one line each, «− value +»
  (`CompactSpeedSleep` in `SpeedSleep.tsx`; any value: speed 0.5–2× in 0.05
  steps, the timer 5–180 min in 5), the light and its strength share one line,
  and the «Звук» row (the equaliser) is gone. Do the same on Android **and on the
  desktop** (and in the bar's «…», `PlayerBar.tsx`): drop the `compact` condition.
- [ ] **Speed changes the pitch too.** On the iPhone `audio.preservesPitch` is
  false (`makeDeck` in `engine.ts`): faster also sounds higher, like a record.
  Turn it on for Android and the desktop (drop `!isIosApp()`) and fix the note in
  `speed.ts`.

- [ ] **«Войти без аккаунта» (guest).** On the iPhone (`isIosApp()` in
  `SignIn.tsx`; `src/features/session/guest.ts`): the app opens on «Мои файлы»
  with no SoundCloud account, the avatar menu offers «Войти в SoundCloud», and
  what needs an account fails quietly. Show the button on Android and the desktop
  too (drop the `isIosApp()` gate), and check each page without an account.
- [ ] **Sign in with Google.** The iPhone's sign-in window shows the window a page
  opens (`createWebViewWith` in `MobilePlugin.swift`), so Google's button works.
  Android's `SignInActivity.kt` needs the same: `setSupportMultipleWindows(true)`,
  `javaScriptCanOpenWindowsAutomatically`, and `onCreateWindow` showing a child
  WebView. Check the desktop window (`signin.rs`) as well.
- [ ] **The sign-in window remembers the account.** The iPhone keeps SoundCloud's
  (and Google's) cookies in a persistent store; Android's `SignInActivity` clears
  them all (`removeAllCookies`). Keep them there too, dropping only the one
  `oauth_token` the app found dead (the iPhone keeps a hash of the last one).
- [ ] **A key that falls out is renewed quietly.** On the iPhone, when SoundCloud
  stops taking the key, soundcloud.com is opened out of sight first
  (`sign_in_silently`, `SilentSignIn` in Swift); only if no fresh `oauth_token`
  comes does the app ask to sign in. Do the same on Android (a hidden WebView) and
  on the desktop (a hidden window), then drop the `isIosApp()` checks in
  `useSession.ts` and `problems/watch.ts`.

- [ ] **Check the seek hush on a phone.** A seek closes the deck's gate in the
  sound graph until the old place's queued sound has run out
  (`STALE_SECONDS` in `engine.ts`, 0.15 s: a guess for Chromium). On the
  iPhone and the Mac the file is loaded again at the new second instead
  (`seekQueued`), which plays it after ~0.17 s with nothing old. On Android,
  seek mid-song: no bit of the old place should play and the hush should not
  feel long; if it does, measure the queue and tune the number.
  The other fixes of 2026-12-10 (sign-in logo, the Mix's gap, sharper comment
  timecodes) are page code and reach Android with the merge.

- [ ] **Tracks as a list.** Settings → Look → «Треки»: «Обложками» or «Списком»
  (`trackView` in `prefs.ts`, the row is `TrackRow.tsx`, chosen in `CoverWall`
  by `useRowsLook`). A list looks like SoundCloud's app: cover, name, artist,
  plays · length, «…» (which then holds «В лайки» too). It is page code and
  shows on any phone-narrow window, so it reaches Android with the merge;
  check it there: scrolling a long likes list, the «…» menu, the now-playing mark.

- [ ] **The keyboard hides the mini player and the sections.** On the iPhone,
  while the keyboard is up (`data-keyboard` on <html>, `src/ui/keyboard.ts`),
  `[data-dock]` (the mini player and the tab bar, `Shell.tsx`) is hidden, so
  only the page and the field stay above it; WebKit's «⌃ ⌄ ✓» bar is removed
  in Swift (`dropAccessoryBar`). Android shortens the window itself, so the
  bars still ride on the keyboard there: set `data-keyboard` from the window's
  height drop (or `visualViewport`) on Android too, and the same CSS applies.
- [ ] **A quieter phone look (2026-12-10).** Page code, so it comes with the
  merge, but check it on Android: page words at 40 px and nearer the top, the
  lines under them hidden (a list's one line stays, faint), big rounds and
  pills 46 px (`--round`), «Слушать подборку» and its rounds in one row, the
  settings' hints behind an «i» by each name, no second «Мои файлы» heading.
  **The desktop wants it too** (the owner, 2026-12-11): the quieter page
  without the phone-width condition, above all the hidden text — the lines
  under the page titles and the settings' hints behind an «i». Titles,
  rounds and pills keep the desktop's own sizes unless they look loud there.

## Not needed on Android

- The keyboard (`src/ui/keyboard.ts`): Android shortens the window for its
  keyboard by itself; the code runs only on the iPhone.
- The lock screen: on the iPhone the Swift side puts its own «now playing» back
  over WebKit's (its ±10 s rounds and «paused»); Android has its own notification.
