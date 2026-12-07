# Cloudify

_[Русская версия](README.ru.md)_

A desktop client for SoundCloud, built with Tauri 2: a Rust core and a React
interface in a few-megabyte app instead of a bundled browser. The window is a
dark room with one light in it — the cover of whatever is playing.

> **Unofficial client. Not affiliated with SoundCloud. Use at your own risk.**
> It talks to SoundCloud's internal web API — the same one soundcloud.com uses —
> because SoundCloud has not issued API keys since 2015. SoundCloud can change
> that API at any time and break this app.

![Home: the mix under the light from the cover](docs/screenshots/en-home.jpg)

## What it does

- **Your whole SoundCloud.** Likes (all of them, not the last few hundred),
  playlists, albums, reposts, the people you follow, stations and history —
  as a wall of covers you can scroll through by month. **Shuffle all**
  shuffles the whole list, not the last twenty tracks.
- **A mix of your own.** The app keeps a diary of what you play — what you
  finished, what you skipped and when — and picks the next tracks from it,
  with one short line saying why. Moods, a slider between the familiar and the
  new, "more like this" and "not that" right in the player. It can also lean
  on the moment: the part of the day, what you're doing, the weather (only if
  you turn it on).
- **The diary itself.** Every play, by days and parts of the day, to look back
  at and play again.
- **A careful player.** Crossfade, even volume (every track measured, so loud
  and quiet uploads play alike), a 10-band equalizer, night mode, balance,
  synced lyrics, keyboard shortcuts, a queue you can rearrange, and a
  full-screen "Now playing" whose light dances to the music.
- **Offline.** Download tracks and whole playlists to play without internet;
  with no network the app opens straight into what you've saved. Your own
  mp3, m4a, flac, ogg and wav files sit in the library next to SoundCloud's.
- **Small kindnesses.** Re-uploads shown with their real artist and title,
  a likes cleanup for what you always skip, search in your own library that
  understands transliteration, a command line (⌘K / Ctrl+K) for everything.
- **Dark, light or as the system is; Russian or English.**

![The library: a wall of covers](docs/screenshots/en-library.jpg)

![Now playing](docs/screenshots/en-playing.jpg)

## Install

Download the file for your system from
[Releases](https://github.com/solarka892/cloudify-player-v2/releases):

- **macOS** (Apple silicon and Intel): `Cloudify_…_universal.dmg`. The app
  isn't signed with an Apple certificate, so the first time macOS refuses to
  open it: open **System Settings → Privacy & Security** and press
  **Open Anyway** next to Cloudify.
- **Windows**: `Cloudify_…_x64-setup.exe` (or the `.msi`). SmartScreen may
  warn about an unknown publisher: **More info → Run anyway**.
- **Linux**: `.AppImage` (make it executable and run it), `.deb` or `.rpm`.

Releases are published here on GitHub only — never on the App Store or Google
Play.

## Build from source

You need [Rust](https://rustup.rs), [Node.js](https://nodejs.org) 24+ and
[pnpm](https://pnpm.io), plus the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your
system.

```sh
pnpm install
pnpm tauri dev      # run the app
pnpm tauri build    # make an installer for this system
```

Checks:

```sh
pnpm check                                      # types, lint, frontend tests
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

A tag like `v0.2.0` builds every desktop installer on GitHub Actions into a
draft release (`.github/workflows/release.yml`). The icon is drawn by
`scripts/icon` (`scripts/icon/build.sh` rebuilds every size, including the
layered macOS 26 icon).

## How it is put together

- `crates/soundcloud` — everything that talks to SoundCloud, and nothing else
  does. Notes on the API it uses: [docs/soundcloud-api.md](docs/soundcloud-api.md).
- `crates/diary`, `crates/sound`, `crates/stash`, `crates/lyrics` — the
  listening diary, measuring and converting audio, what the app keeps on disk,
  lyrics.
- `src-tauri` — the app: windows, sign-in, downloads, the bridge to the
  interface.
- `src` — the React interface; every word it shows lives in `src/i18n`.

More in [docs/architecture.md](docs/architecture.md) and the full feature
list in [docs/features.md](docs/features.md) (both in Russian).

## Privacy

Your SoundCloud token is kept in the operating system's keychain — never in a
file, never in a log. The app talks to SoundCloud, and to
[LRCLIB](https://lrclib.net) for lyrics. The weather for the mix comes from
[Open-Meteo](https://open-meteo.com), only if you turn it on, and only for the
city you name. An AI is optional and off until you set it up — a local Ollama
(nothing leaves your computer), an OpenAI-compatible service or Anthropic with
your own key (kept in the keychain too). Each task is switched on separately,
and the settings say exactly what it sends: the words you typed, an upload's
title and uploader, a fresh track's public description, or — only when you
press the button — a track's audio. Never your sign-in, diary or library.
Nothing else: no telemetry, no analytics, no server of its own.
The diary stays on your computer.

## License

[MIT](LICENSE)
