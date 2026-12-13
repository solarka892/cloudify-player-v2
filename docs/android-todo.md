# The same on Android (and the desktop)

The desktop's share of this list was done on 2026-12-11 (branch
`feat/desktop-parity`): the compact «…», speed with pitch, the guest, Google in
the sign-in window, the window that remembers the account, the quiet renewal
(a hidden window) and the quieter page. What is left below is Android's.

What the iPhone app has and the others do not yet. Shared page code reaches
Android when `feat/ios` is merged into it; this list is for what each side does
natively, and for page changes made on the iPhone first.

- [x] **Haptics (Вибрация).** Done on Android (2026-12-10): the `haptic` command
  runs on Android too, `View.performHapticFeedback` in `MobilePlugin.kt` (no
  VIBRATE permission; the system's «touch feedback» switch is kept). Still to
  feel on a real phone: the emulator has no motor.
- [x] **A compact «…» in «Сейчас играет».** Everywhere now (2026-12-10): the
  steppers (`CompactSpeedSleep`) in «Сейчас играет» and the bar's «…»; the old
  chip rows are gone. The «Звук» row goes on phones only: on a computer it is
  the way to the equaliser from the full-screen player.
- [x] **Speed changes the pitch too.** Everywhere now (2026-12-10):
  `preservesPitch = false` in `makeDeck`, the note in `speed.ts` fixed.
- [x] **«Войти без аккаунта» (guest).** Everywhere now (2026-12-10), no gate in
  `SignIn.tsx`. Still to check: each page without an account, on a phone and a
  computer.
- [x] **Sign in with Google.** Android (`SignInActivity.kt`, a child WebView over
  the page) and the computer (`signin.rs`: `on_new_window` opens it as one more
  window, closed with the sign-in), 2026-12-10. Still to check with a real
  Google account, on both.
- [x] **The sign-in window remembers the account.** Android (`WebSession.kt`)
  and the computer (`signin.rs`, no longer incognito; the hash of the last key
  handed is `signin-handed` in the app's data folder), 2026-12-10. Only the key
  the app found dead is dropped, after 4 s, and the page asks again.
- [x] **A key that falls out is renewed quietly.** Android (`SilentSignIn`) and the
  computer (`renew` in `signin.rs`, a hidden soundcloud.com window), 12 s at
  most; the page asks on every device. Still to check with a real account.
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
  **The desktop wants it too** (the owner, 2026-12-11): the quieter page
  without the phone-width condition, above all the hidden text — the lines
  under the page titles and the settings' hints behind an «i». Titles,
  rounds and pills keep the desktop's own sizes unless they look loud there.

## Not needed on Android

- The keyboard's measuring (`src/ui/keyboard.ts`): Android shortens the window
  for its keyboard by itself and its Kotlin side sets `data-keyboard`; the page's
  own measuring runs only on the iPhone.
- The lock screen: on the iPhone the Swift side puts its own «now playing» back
  over WebKit's (its ±10 s rounds and «paused»); Android has its own notification.
