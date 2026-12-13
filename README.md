<div align="center">

![Cloudify — SoundCloud, upgraded](docs/screenshots/banner-en.jpg)

**A free desktop client for SoundCloud.** All your likes, a mix drawn from your own listening diary, and a careful player — in a few-megabyte app built with Rust and Tauri.

[![Latest release](https://img.shields.io/github/v/release/solarka892/cloudify-player-v2?label=release&color=e85aa0)](https://github.com/solarka892/cloudify-player-v2/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/solarka892/cloudify-player-v2/total?color=7d6cf2)](https://github.com/solarka892/cloudify-player-v2/releases)
![macOS · Windows · Linux](https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-161618)
[![License: MIT](https://img.shields.io/badge/license-MIT-161618)](LICENSE)

[**Download**](https://github.com/solarka892/cloudify-player-v2/releases/latest) · [**Website**](https://cloudify-player-v2.vercel.app) · [Русская версия](README.ru.md)

</div>

> **Unofficial client. Not affiliated with SoundCloud. Use at your own risk.**
> It talks to SoundCloud's internal web API — the same one soundcloud.com uses —
> because SoundCloud has not issued API keys since 2015. SoundCloud can change
> that API at any time and break this app.

## What it does

The window is a dark room with one light in it — the cover of whatever is playing.

- **Your whole SoundCloud.** Likes (all of them, not the last few hundred),
  playlists, albums, reposts, the people you follow, stations and history — as
  a wall of covers you can scroll through by month. **Shuffle all** shuffles the
  whole list, not the last twenty tracks.
- **A mix of your own.** The app keeps a diary of what you play — what you
  finished, what you skipped and when — and picks the next tracks from it, with
  one short line saying why. Moods, a slider between the familiar and the new,
  "more like this" and "not that" right in the player. It can also lean on the
  moment: the part of the day, what you're doing, the weather (only if you turn
  it on) and how a track sounds.
- **A careful player.** Crossfade, even loudness (every track is measured), a
  10-band equalizer, night mode, balance, synced lyrics that follow slowed and
  sped-up uploads, a queue you can rearrange, a mini player, and a full-window
  "Now playing" whose light dances to the music.
- **Offline.** Download tracks and whole playlists; with no network the app
  opens straight into what you've saved. Your own mp3, m4a, flac, ogg and wav
  files sit in the library and in your playlists, next to SoundCloud's.
- **Small kindnesses.** Re-uploads shown with their real artist and title, a
  likes cleanup for what you always skip, search in your own library that
  understands transliteration, a command line (⌘K / Ctrl+K) for everything.
- **If you want more.** Last.fm scrobbling, a Discord status, sync of your
  settings, diary and files through your own cloud folder, an optional AI by
  your own key or a local Ollama. All of it off until you turn it on.
- **Dark, light or as the system is** — in English, Russian, Ukrainian,
  Belarusian, German, Spanish and French.

| | |
|:---:|:---:|
| ![The library: a wall of covers](docs/screenshots/en-library.jpg) | ![Now playing, with lyrics in time](docs/screenshots/en-playing.jpg) |
| **The library** — a wall of covers | **Now playing** — lyrics in time |
| ![The diary](docs/screenshots/en-diary.jpg) | ![An artist](docs/screenshots/en-artist.jpg) |
| **The diary** — every play, by days | **An artist** — radio, pins, everything |
| ![Sound: equalizer and crossfade](docs/screenshots/en-sound.jpg) | ![The light theme](docs/screenshots/en-light.jpg) |
| **Sound** — equalizer, levelling, crossfade | **Light theme** |

## Install

Download the file for your system from
[Releases](https://github.com/solarka892/cloudify-player-v2/releases/latest):

| System | File |
|---|---|
| **macOS** (Apple silicon and Intel) | `Cloudify_1.0.0_universal.dmg` |
| **Windows** | `Cloudify_1.0.0_x64-setup.exe` (or the `.msi`) |
| **Linux** | `.AppImage` (make it executable and run it), `.deb` or `.rpm` |
| **Android** 8+ (when a release has it) | `Cloudify_1.0.0_android.apk` |

The app isn't signed with an Apple or Microsoft certificate, so the first launch
needs one extra step:

- **macOS:** open the app once, then go to **System Settings → Privacy &
  Security** and press **Open Anyway** next to Cloudify.
- **Windows:** if SmartScreen warns about an unknown publisher, press
  **More info → Run anyway**.
- **Android:** open the `.apk` and allow your browser or file manager to
  install apps when Android asks. Sync on a phone goes through Google Drive.

Releases are published here on GitHub only — never on the App Store or Google
Play.

## Privacy

Your SoundCloud token is kept in the operating system's keychain — never in a
file, never in a log. The app talks to SoundCloud, and to
[LRCLIB](https://lrclib.net) for lyrics; on a computer it also asks this
repository's releases on GitHub, every few hours, whether there is a newer
version (and downloads it when you press «Update»). Everything else is off until you turn
it on, and the settings say exactly what it sends: the weather from
[Open-Meteo](https://open-meteo.com) for the city you name, Last.fm, Discord, a
proxy of your own, and an AI — a local Ollama (nothing leaves your computer), an
OpenAI-compatible service or Anthropic, with your own key kept in the keychain
too. Never your sign-in, diary or library. No telemetry, no analytics, no
server of its own. The diary stays on your computer.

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

Android needs a JDK 17, the Android SDK with the NDK, and Rust's Android
targets (see Tauri's prerequisites). Then:

```sh
pnpm tauri android build --debug --target aarch64 --apk
```

The Android project is kept in `src-tauri/gen/android`; Cloudify's own Kotlin
is in `plugins/mobile`.

A tag like `v1.0.0` builds every desktop installer on GitHub Actions into a
draft release (`.github/workflows/release.yml`). The icon is drawn by
`scripts/icon` (`scripts/icon/build.sh` rebuilds every size, including the
layered macOS 26 icon). The website lives in [`site/`](site), the promo video in
[`promo/`](promo).

## How it is put together

- `crates/soundcloud` — everything that talks to SoundCloud, and nothing else
  does. Notes on the API it uses: [docs/soundcloud-api.md](docs/soundcloud-api.md).
- `crates/diary`, `crates/sound`, `crates/stash`, `crates/lyrics`,
  `crates/catalog`, `crates/cloudsync`, `crates/lastfm`, `crates/ai` — the
  listening diary, measuring and converting audio, what the app keeps on disk,
  lyrics, real names for re-uploads, sync, scrobbling and the optional AI.
- `src-tauri` — the app: windows, sign-in, downloads, the bridge to the
  interface.
- `src` — the React interface; every word it shows lives in `src/i18n`.

More in [docs/architecture.md](docs/architecture.md) and the full feature list
in [docs/features.md](docs/features.md) (both in Russian).

## License

[MIT](LICENSE)
