# The same on Android (and the desktop)

What the iPhone app has and the others do not yet. Shared page code reaches
Android when `feat/ios` is merged into it; this list is for what each side does
natively, and for page changes made on the iPhone first.

- [x] **Haptics (Вибрация).** Done on Android (2026-12-10): the `haptic` command
  runs on Android too, `View.performHapticFeedback` in `MobilePlugin.kt` (no
  VIBRATE permission; the system's «touch feedback» switch is kept). Still to
  feel on a real phone: the emulator has no motor.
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

- [x] **The keyboard hides the mini player and the sections.** Done on Android
  (2026-12-10): `sendInsets` in `MobilePlugin.kt` sets `data-keyboard` while the
  keyboard is up (no `--keyboard`: the WebView itself is already shorter).
- [ ] **A quieter phone look (2026-12-10).** Page code, so it comes with the
  merge, but check it on Android: page words at 40 px and nearer the top, the
  lines under them hidden (a list's one line stays, faint), big rounds and
  pills 46 px (`--round`), «Слушать подборку» and its rounds in one row, the
  settings' hints behind an «i» by each name, no second «Мои файлы» heading.

## Not needed on Android

- The keyboard (`src/ui/keyboard.ts`): Android shortens the window for its
  keyboard by itself; the code runs only on the iPhone.
- The lock screen: on the iPhone the Swift side puts its own «now playing» back
  over WebKit's (its ±10 s rounds and «paused»); Android has its own notification.
