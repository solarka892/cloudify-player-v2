---
name: Cloudify
description: An unofficial SoundCloud desktop client where the only colour is the music that is playing.
colors:
  ground: "#08080a"
  panel: "#121215"
  panel-hover: "#18181c"
  dock: "#0c0c0f"
  line: "rgb(255 255 255 / 0.08)"
  fg: "#f4f4f6"
  fg-muted: "rgb(244 244 246 / 0.62)"
  fg-faint: "rgb(244 244 246 / 0.5)"
  ink: "#0b0b0d"
  glow-1: "#ff9d6b"
  glow-2: "#ff4fa3"
  glow-3: "#6b7bff"
  smoke: "rgb(10 10 12 / 0.62)"
  smoke-hover: "rgb(40 40 46 / 0.72)"
  rim: "rgb(255 255 255 / 0.16)"
  veil: "rgb(255 255 255 / 0.07)"
typography:
  display:
    fontFamily: "Unbounded Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "min(132px, 15cqi)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.055em"
  headline:
    fontFamily: "Unbounded Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(64px, 8vw, 112px)"
    fontWeight: 800
    lineHeight: 0.92
    letterSpacing: "-0.055em"
  section:
    fontFamily: "Unbounded Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
  lead:
    fontFamily: "Manrope Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.45
  title:
    fontFamily: "Manrope Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 800
    lineHeight: 1.25
  body:
    fontFamily: "Manrope Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.4
  label:
    fontFamily: "Manrope Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 700
    lineHeight: 1.4
    fontFeature: "\"tnum\""
  badge:
    fontFamily: "Manrope Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 800
    lineHeight: 1
rounded:
  hairline: "2px"
  sm: "4px"
  key: "7px"
  thumb: "9px"
  md: "12px"
  art: "14px"
  menu: "16px"
  tile: "18px"
  card: "22px"
  cover: "26px"
  pill: "9999px"
spacing:
  chip-gap: "8px"
  action-gap: "12px"
  card-pad: "16px"
  section-gap: "18px"
  gutter-tight: "28px"
  grid-gap: "32px"
  grid-row-gap: "40px"
  wall-gap: "24px"
  wall-row-gap: "28px"
  gutter: "56px"
components:
  button-primary:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    rounded: "{rounded.pill}"
    height: "54px"
    padding: "0 26px 0 20px"
  button-round:
    backgroundColor: "{colors.smoke}"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    size: "54px"
  button-round-hover:
    backgroundColor: "{colors.smoke-hover}"
  chip-mood:
    backgroundColor: "{colors.smoke}"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 15px"
  chip-mood-selected:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
  nav-tab:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.pill}"
    height: "38px"
    padding: "0 16px"
  nav-tab-current:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
  command-well:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.fg-muted}"
    rounded: "20px"
    height: "40px"
    width: "340px"
    padding: "0 6px 0 16px"
  command-well-hover:
    backgroundColor: "rgb(255 255 255 / 0.1)"
  command-line:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    width: "min(640px, calc(100vw - 64px))"
  command-field:
    textColor: "{colors.fg}"
    height: "60px"
    padding: "0 16px 0 20px"
  command-group-name:
    textColor: "{colors.fg-faint}"
    padding: "12px 12px 6px"
  command-row:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 10px"
  command-row-track:
    height: "52px"
  command-row-active:
    backgroundColor: "rgb(255 255 255 / 0.06)"
    textColor: "{colors.fg}"
  command-icon-well:
    backgroundColor: "{colors.veil}"
    rounded: "10px"
    size: "36px"
  command-icon-well-active:
    textColor: "{colors.glow-1}"
  badge-network:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.fg-muted}"
    typography: "{typography.badge}"
    rounded: "8px"
    height: "22px"
    padding: "0 8px"
  command-foot:
    textColor: "{colors.fg-faint}"
    height: "42px"
    padding: "0 16px"
  card-panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  card-panel-hover:
    backgroundColor: "{colors.panel-hover}"
  badge-state:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.fg-muted}"
    typography: "{typography.badge}"
    rounded: "8px"
    padding: "4px 8px"
  chip-section:
    backgroundColor: "{colors.smoke}"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 15px"
  chip-section-current:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
  input-filter:
    backgroundColor: "{colors.smoke}"
    textColor: "{colors.fg}"
    rounded: "20px"
    height: "40px"
    width: "340px"
    padding: "0 6px 0 16px"
  input-filter-focus:
    backgroundColor: "{colors.smoke-hover}"
  button-jump:
    backgroundColor: "rgb(26 26 30 / 0.84)"
    textColor: "rgb(255 255 255 / 0.85)"
    rounded: "{rounded.pill}"
    size: "40px"
  button-jump-hover:
    backgroundColor: "rgb(48 48 54 / 0.92)"
    textColor: "#ffffff"
  month-bubble:
    backgroundColor: "rgb(22 22 26 / 0.82)"
    textColor: "#ffffff"
    typography: "{typography.title}"
    rounded: "19px"
    height: "38px"
    padding: "0 17px"
  month-bubble-held:
    backgroundColor: "rgb(34 34 40 / 0.9)"
  month-handle:
    width: "22px"
    height: "52px"
  month-handle-bar:
    backgroundColor: "rgb(255 255 255 / 0.42)"
    rounded: "3px"
    width: "5px"
    height: "44px"
  month-handle-bar-active:
    backgroundColor: "rgb(255 255 255 / 0.9)"
    width: "8px"
    height: "52px"
  month-handle-bar-held:
    backgroundColor: "{colors.glow-1}"
  track-tile:
    backgroundColor: "{colors.panel-hover}"
    textColor: "{colors.fg}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    width: "196px"
  track-tile-play:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "56px"
  track-tile-round:
    backgroundColor: "rgb(10 10 12 / 0.72)"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    size: "36px"
  track-tile-round-hover:
    backgroundColor: "rgb(40 40 46 / 0.9)"
  badge-preview:
    backgroundColor: "rgb(0 0 0 / 0.65)"
    textColor: "rgb(255 255 255 / 0.9)"
    rounded: "6px"
    padding: "4px 6px"
  tile-playlist:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.tile}"
    padding: "10px"
  tile-playlist-hover:
    backgroundColor: "{colors.panel-hover}"
  tile-person:
    rounded: "{rounded.tile}"
    padding: "10px"
  tile-person-hover:
    backgroundColor: "{colors.panel}"
  tile-play:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  menu-floating:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.menu}"
    width: "240px"
    padding: "6px"
  menu-item:
    textColor: "{colors.fg-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 12px"
  menu-item-hover:
    backgroundColor: "rgb(255 255 255 / 0.06)"
    textColor: "{colors.fg}"
  filter-column:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    width: "240px"
    padding: "14px"
  filter-choice:
    textColor: "{colors.fg-muted}"
    rounded: "10px"
    height: "34px"
    padding: "0 10px"
  filter-choice-on:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
  filter-pill:
    backgroundColor: "rgb(255 255 255 / 0.06)"
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.pill}"
    height: "30px"
    padding: "0 11px"
  filter-pill-on:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
  switch:
    backgroundColor: "rgb(255 255 255 / 0.16)"
    rounded: "{rounded.pill}"
    width: "36px"
    height: "22px"
  switch-on:
    backgroundColor: "{colors.glow-1}"
  track-row-found:
    textColor: "{colors.fg}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    height: "56px"
    padding: "0 10px"
  track-row-found-hover:
    backgroundColor: "rgb(255 255 255 / 0.05)"
  track-row-round:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.pill}"
    size: "32px"
  track-row-round-hover:
    backgroundColor: "rgb(255 255 255 / 0.08)"
    textColor: "{colors.fg}"
  aside-cover:
    rounded: "{rounded.cover}"
    width: "clamp(180px, 20cqi, 240px)"
  player-bar:
    backgroundColor: "{colors.dock}"
    height: "84px"
  player-play:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  player-mode:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.pill}"
    size: "32px"
  player-mode-on:
    textColor: "{colors.glow-1}"
  player-round-open:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
  player-resume-mark:
    backgroundColor: "{colors.panel-hover}"
    textColor: "{colors.fg}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  sheet-queue:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    width: "min(430px, calc(100vw - 32px))"
    height: "min(660px, calc(100vh - 180px))"
  queue-row:
    textColor: "{colors.fg}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    height: "56px"
  queue-row-hover:
    backgroundColor: "rgb(255 255 255 / 0.05)"
  sheet-keys:
    backgroundColor: "{colors.panel}"
    padding: "22px 32px"
  keycap:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.fg}"
    rounded: "{rounded.key}"
    height: "26px"
    padding: "0 7px"
  keycap-small:
    height: "22px"
    padding: "0 6px"
  key-drawn:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
    rounded: "{rounded.key}"
    size: "34px"
  key-drawn-lit:
    backgroundColor: "{colors.glow-1}"
    textColor: "{colors.ink}"
  status-button:
    backgroundColor: "rgb(255 255 255 / 0.08)"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "38px"
    padding: "0 15px 0 12px"
  status-button-hover:
    backgroundColor: "rgb(255 255 255 / 0.13)"
  status-button-open:
    backgroundColor: "rgb(255 255 255 / 0.16)"
  status-button-expired:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
  panel-problems:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    width: "min(440px, calc(100vw - 44px))"
    padding: "8px"
  problem-card:
    textColor: "{colors.fg}"
    rounded: "{rounded.menu}"
    padding: "14px 14px 14px 16px"
  problem-card-focused:
    backgroundColor: "rgb(255 255 255 / 0.04)"
  problem-action:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "32px"
    padding: "0 13px"
  problem-action-hover:
    backgroundColor: "rgb(255 255 255 / 0.16)"
  sheet-expired:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    width: "min(460px, calc(100vw - 44px))"
    padding: "22px 22px 20px"
  button-sign-in-again:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "46px"
    padding: "0 22px 0 18px"
  inbox-round:
    backgroundColor: "rgb(255 255 255 / 0.08)"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    size: "38px"
  inbox-round-hover:
    backgroundColor: "rgb(255 255 255 / 0.13)"
  inbox-round-open:
    backgroundColor: "rgb(255 255 255 / 0.16)"
  inbox-dot:
    backgroundColor: "{colors.glow-1}"
    rounded: "{rounded.pill}"
    size: "8px"
  panel-inbox:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    width: "min(460px, calc(100vw - 44px))"
  inbox-row:
    textColor: "{colors.fg}"
    rounded: "{rounded.md}"
    padding: "10px"
  inbox-row-hover:
    backgroundColor: "rgb(255 255 255 / 0.04)"
  comment-quote:
    backgroundColor: "rgb(255 255 255 / 0.05)"
    textColor: "{colors.fg}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  held-pill:
    backgroundColor: "rgb(10 10 12 / 0.86)"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 14px 0 12px"
  chip-setting:
    backgroundColor: "rgb(10 10 12 / 0.66)"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 15px"
  chip-setting-open:
    backgroundColor: "{colors.smoke-hover}"
  day-strip-day:
    textColor: "{colors.fg-faint}"
    rounded: "8px"
    height: "52px"
    width: "26px"
  day-strip-day-current:
    backgroundColor: "rgb(10 10 12 / 0.66)"
    textColor: "{colors.fg}"
  part-block:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    padding: "6px"
  stats-card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    padding: "18px 20px 20px"
  stats-tile:
    backgroundColor: "{colors.panel}"
    rounded: "18px"
    padding: "14px 16px"
  stats-bar:
    backgroundColor: "rgb(255 255 255 / 0.26)"
    rounded: "4px 4px 1px 1px"
  stats-bar-lit:
    backgroundColor: "{colors.glow-1}"
  part-play:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "36px"
  play-row:
    textColor: "{colors.fg}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    height: "56px"
    padding: "0 10px"
  play-row-hover:
    backgroundColor: "rgb(255 255 255 / 0.04)"
  button-more:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "32px"
    padding: "0 12px"
  panel-setting:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.menu}"
    width: "340px"
    padding: "8px"
  panel-option:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.md}"
    height: "40px"
    padding: "0 12px"
  panel-option-checked:
    backgroundColor: "rgb(255 255 255 / 0.1)"
    textColor: "{colors.fg}"
  sheet-desk:
    backgroundColor: "{colors.panel}"
    padding: "22px 32px 26px"
  desk-strip-cover:
    rounded: "{rounded.md}"
  mix-slider-rail:
    backgroundColor: "rgb(255 255 255 / 0.16)"
    rounded: "{rounded.pill}"
    height: "6px"
  mix-slider-knob:
    backgroundColor: "#ffffff"
    rounded: "{rounded.pill}"
    size: "24px"
  source-row:
    textColor: "{colors.fg}"
    rounded: "{rounded.md}"
    padding: "8px 10px"
  source-row-hover:
    backgroundColor: "rgb(255 255 255 / 0.04)"
  source-well:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.fg-muted}"
    rounded: "10px"
    size: "34px"
  source-well-on:
    textColor: "{colors.glow-1}"
  weight-group:
    backgroundColor: "rgb(255 255 255 / 0.06)"
    rounded: "{rounded.pill}"
    height: "28px"
    padding: "2px"
  weight-option:
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
  weight-option-pressed:
    backgroundColor: "rgb(255 255 255 / 0.14)"
    textColor: "{colors.fg}"
  switch-source:
    backgroundColor: "rgb(255 255 255 / 0.16)"
    rounded: "{rounded.pill}"
    width: "38px"
    height: "22px"
  switch-source-on:
    backgroundColor: "{colors.glow-1}"
  press-chip:
    backgroundColor: "{colors.veil}"
    textColor: "{colors.fg}"
    rounded: "{rounded.pill}"
    height: "30px"
    padding: "0 6px 0 12px"
  learn-badge:
    backgroundColor: "rgb(255 255 255 / 0.06)"
    textColor: "{colors.fg-muted}"
    rounded: "{rounded.pill}"
    height: "28px"
    padding: "0 12px 0 10px"
  learn-badge-on-light:
    backgroundColor: "rgb(10 10 12 / 0.66)"
    textColor: "rgb(255 255 255 / 0.85)"
---

# Design System: Cloudify

## Overview

**Creative North Star: "The Light From the Cover"**

Cloudify is a near-black room with one light source: the cover of whatever is playing. Three hues are read from that artwork, lifted so they glow on a dark ground, and drawn as a soft ribbon of light behind one very large word. Everything else in the window stays neutral, so the music is always the only colour on screen. When the track changes, the whole interface (the light, the progress fills, the mark, the focus ring, the text selection) cross-fades to the new cover over 1.6 seconds.

The window is built for hours of background listening. The light swells with the playing track's real loudness curve, slows to a drift when paused, and costs almost nothing when nobody is looking. Type is big and heavy where it names a place and calm everywhere else. Surfaces are soft, rounded, tonal steps of near-black; actions are white pills and smoky rounds. Real artwork appears wherever a track, playlist or person is shown, and a missing cover is a quiet tile, never a broken image.

The mood is close to a large streaming service's dark "for you" screen in polish and energy, but the layout, names, mark and colours are Cloudify's own. No fixed brand accent exists, and none of SoundCloud's or Yandex Music's brand marks or signature colours are used.

**Key Characteristics:**
- Near-black ground; all colour comes from the playing cover through three live `--glow-*` variables.
- A blurred, grain-covered ribbon of light behind one huge Unbounded word.
- White pill for the primary action; smoky round buttons with a 1 px inner rim for the rest.
- Heavy Manrope (600 and up) for all running text; Unbounded only for names of places.
- Rounded tonal panels instead of borders and shadows.
- Big real covers as the way into music: a wall you point at, and the light takes the hues of what you point at.
- Motion that is slow, soft, cheap at idle, and off under reduced motion (the system's, or «Уменьшить движение» in the settings, which means the same everywhere).
- The light behind a page's big word is as strong as «Свет на страницах» says: full by default, 70 % or 40 % when asked (`--page-light` on the ribbon, never on its grain).

## Colors

A neutral near-black scale with no accent of its own, plus three colours that the music supplies at run time.

### Primary
- **Cover Glow** (`glow-1`, default warm apricot): the lead hue of the playing cover. It colours the mark, the focus ring, the caret, text selection, the "now playing" title in lists, the liked heart, and the head of every progress fill.
- **Cover Glow Two** (`glow-2`, default hot rose): the second cover hue; the tail of progress fills and waveform bars, and a stop in the ribbon gradients.
- **Cover Glow Three** (`glow-3`, default electric periwinkle): the third cover hue; it lives only in the ribbon.

The three hex values in the frontmatter are the registered initial values shown before any cover has been read. At run time the values come from `coverPalette.ts`: the three most present hues of the artwork, saturation raised by 0.25 and lightness clamped to 52–66 % so they glow on the ground. A cover with fewer hues gets neighbours of its main hue; a colourless cover keeps a warm default.

### Neutral
- **Ground** (`ground`): the window itself, the hero behind the light, and the backing the top bar grows (at 80 % with a strong blur) once the page scrolls under it.
- **Panel** (`panel`): every card, tile, popover and skeleton block.
- **Panel Lift** (`panel-hover`): hover state of panels, and the fill behind artwork while it loads or when it is missing.
- **Dock** (`dock`): the player bar, one step above ground so it reads as a separate floor.
- **Line** (`line`): the hairline on top of the player bar, around floating menus and the sheets that rise over the player (the queue, and the key help and «Настроить подборку» on all but their bottom edge), the command line's border, the rule under its field and the one over its foot, the separator between the diary's keep choices and «Стереть дневник», the one rule under a wide list's column heads, the rule over a thread's reply line in «Сообщения», and the inner rim of the mark over the waveform after a restart. Nowhere else.
- **Paper White** (`fg`): primary text and icons on hover.
- **Muted** (`fg-muted`): artist names, secondary lines, idle icons, nav tabs at rest.
- **Faint** (`fg-faint`): counts, durations, timestamps, the disclaimer. It is the lowest text tone allowed and is used only for short labels.
- **Ink** (`ink`): text and icons on white pills and the selected chip.
- **Smoke** (`smoke`, `smoke-hover`) with **Rim** (`rim`): the translucent dark fill and 1 px inner rim of everything that sits on the light: secondary round buttons, mood, section and setting chips, the library's and the diary's filter well, the day on screen in the diary's day strip, and the learning badge beside the mood chips. Over a cover (the heart and «…» rounds on a track tile) the smoke deepens to black at 72 %, 90 % on hover, so the rounds hold up on any artwork.
- **Veil** (`veil`): white at 7 % for wells on ground or panel: the top bar's command well, the command line's icon wells and its «нужна сеть» badge, the token input, the rounds of the browser rows in sign-in, the city field in «Где ты», state badges, the keyboard hint, keycaps.

### Themes
The room above is the dark theme, and the default. **Тема** in the account menu and in «Настройки» adds a light one and «Как в системе», which follows macOS or Windows as they change (and looks again when the window comes back into focus). The choice is kept per window and put on `<html>` as `data-theme="dark" | "light"` before the first frame, so the window never flashes the other theme.

The light theme is the same room with the lights on, not a second design: every neutral is a token, and the theme swaps their values. Ground becomes warm paper (`#f4f3f0`), panels white, text near-black; **Pill** (`pill`) turns near-black with white **Ink**, so the primary action stays the strongest thing on screen. **Tint** (`tint`), the colour every translucent wash is made of (veil, hovers, tracks of sliders), turns from white to black. Smoke turns to white frosted glass with a dark rim; **Smoke Solid** (`smoke-solid`, tooltips and notices over anything) and **Glass** (`glass`, `glass-hover`: the month handle and the floating «наверх» round) follow it. **Shadow** (`shadow`) drops from black at 80 % to 22 %, and **Haze** (`haze`), the soft shadow behind the huge words over the light, turns from dark to a white bloom. The music still paints: the glow colours are the cover's in both themes, and the ribbon draws the same bands on paper.

Three things do not change with the theme. **On Glow** (`on-glow`): marks and text on a glow fill (the downloaded arrow, a picked checkbox, a pressed keycap) stay near-black, because the glow is bright in both themes. What sits on a dark scrim over a cover (the play mark on a row's cover, a wall tile's badges) stays white. And the full-screen player is a `.dark-room`: a stage lit by the cover, dark whatever the theme.

### Named Rules
**The Music Paints Rule.** No component gets a fixed accent colour. Anything that needs emphasis takes `glow-1`/`glow-2` (or white for actions); everything else stays on the neutral scale.

**The No Yellow Turn Rule.** Moods may rotate the cover's hues (`hueShift`), but a rotated hue that lands between 44° and 68° is pushed out to orange or lime. A cover's own yellow is the music's and stays; a yellow the app produces itself is never allowed.

**The Cross-Fade Rule.** Glow colours never jump. They are registered with `@property` and transition over 1.6 s on `:root`; reduced motion switches them instantly.

**The Pointed Light Rule.** A page's own light may borrow colours locally by setting `--glow-*` on its wrapper: first from the cover the pointer or focus rests on (a tile on a wall, or a found track's row), else from the opened playlist or person, else from the artist a search names, else it keeps the playing track's. Pointing answers the hand in 0.6 s after a 70 ms rest (so a sweep across covers does not flicker); everything else crosses over in 1.6 s; leaving the covers gives the light back. Only the light relights: progress fills, focus ring and selection keep the playing track's colours.

**The Smoke On Light Rule.** Anything placed on the light is smoke with a rim, never veil: a white wash vanishes into the light's brightest band. Veil is for wells on ground.

**The Grey Light Rule.** While there is no network or the sign-in has expired, the light from the cover goes grey (`grayscale(1) brightness(0.5)`; in the light theme `grayscale(1) opacity(0.55)`, so it fades rather than darkens) on the shell and on the sign-in and unreachable stages, and the colour comes back the same way when they return, both over 1.6 s (instantly under reduced motion). The ribbon keeps moving; only its colour is taken. Nothing else in the window changes colour for it.

## Typography

**Display Font:** Unbounded Variable (with ui-sans-serif, system-ui)
**Body Font:** Manrope Variable (with ui-sans-serif, system-ui)

Both are self-hosted through fontsource, with Cyrillic, and ship inside the app.

**Character:** Unbounded's wide, rounded extra-bold makes one word fill the screen like a poster; Manrope at semibold and heavier keeps every small line sturdy and legible on near-black.

### Hierarchy
- **Display** (Unbounded 800, `min(132px, 15cqi)`, 0.92, −0.055em, single line): the one big word of a full screen: «Подборка», «Cloudify» on sign-in, the offline title. It scales with its container so it never wraps or clips in a 960 px window, and carries a soft dark text shadow to sit on the light. «Библиотека» is the same face one step smaller (`min(108px, 12.5cqi)`), because its actions and chips share the first screen; «Дневник» is that size again, also held to 15vh so a short window still shows plays in its first view.
- **Fitted name** (Unbounded 800, 0.92, −0.055em, same text shadow): the name of an opened playlist or person, and the search page's title (the found artist's name, or the query itself), which can be anything. It is measured, not guessed: one line up to 112 px while that stays at 64 px or more; otherwise balanced over two lines up to 84 px (no smaller than 44 px); a very long name gets three lines at 34–60 px. Never clipped mid-letter, never shrunk to body size.
- **Headline** (Unbounded 800, `clamp(64px, 8vw, 112px)`, 0.92, −0.055em): the title of a section page that is not built yet.
- **Section** (Unbounded 700, 19px, 1, −0.02em): section titles («Продолжить», «Лайки», «Плейлисты»), the key help's «Клавиши», the desk's «Настроить подборку», the inbox panel's «Уведомления», the diary's day dates («Сегодня, 4 ноября», the date after the comma in `fg-muted`), and the wordmark beside the mark; 15px in the titles of the diary's small panels («Сколько хранить», «Где ты»).
- **Lead** (Manrope 600, 17px, 1.45, max 42–52ch): the one line under a display word, in white at 80 % with a soft shadow when it sits on the light. The diary's lead drops to 15px at 1.4 when the window is 700 px tall or less. The command line's field is the lead's size at 700, so what is typed reads as the line's one statement.
- **Title** (Manrope 800, 14–16.5px, about 1.25): track and playlist titles in rows, cards, tiles and the player (14.5px under a track tile and in a found track's row, 14px under playlist and person tiles; 14.5px in the command line's rows); 19px bold under the hero cover; 15.5px for a diary part's name («Ночь на 4-е», «Утро»).
- **Body** (Manrope 600, 14px, 1.4): the default for everything; nav tabs and secondary buttons go to 700 at 15px.
- **Label** (Manrope 700, 12.5–13.5px, tabular figures): counts, durations, times, timestamps, plan names, helper text; the count inside a section chip (12.5px at 55 %), the match count inside the filter («120 из 1 312»), the line under a playlist, person or station tile; the filter column's group names, genre counts and the found rows' genre, plays and date cells (12.5px faint); in the diary, a play's time, source and ending (12.5px), a day's and a part's facts (13px faint), the sky word (12.5px faint) and the day strip's dates (10.5px); in the selection's desk, the column names in 13px faint 800 and the source lines, legend and artist figures (12–12.5px); the player's «почему» line (12.5px faint); in the command line, its group names (12.5px faint 800), a row's second line, state and duration (12.5px faint) and its foot (12px faint bold); in the feed, the «when» column and a playlist row's track count (12.5px faint), «Плейлист» / «Альбом» and «репост от» (13px faint bold); in the inbox, the day names and how long ago (12.5px faint bold).
- **Badge** (Manrope 800, 11px, 1): state badges on rows («Go+ · 30 с», «не в твоём регионе», the command line's «нужна сеть») and the keyboard hint; 10.5px on the Go+ chip that sits on a cover.

### Named Rules
**The Place Name Rule.** Unbounded names places: the hero word, page titles, section titles, the titles of panels and sheets («Клавиши», «Настроить подборку», «Что не так», «Вход устарел», «Уведомления», «Сколько хранить», «Где ты»), the diary's day dates and the wordmark. It never sets a track title, a button, a label or a sentence.

**The Heavy Body Rule.** Manrope never drops below 600. Hierarchy among small text comes from weight (600 / 700 / 800) and the three text tones, not from thin weights.

## Layout

A full-height window: the page scrolls under a floating 68 px top bar, and an 84 px player bar is pinned below the scroll area. The window is never narrower than 960 × 600 (1280 × 820 by default); on macOS the top bar starts at 94 px to clear the traffic lights, otherwise at 28 px.

- **Gutter:** 56 px on both sides of every page; 28 px inside the top bar and the player bar.
- **Top bar:** its items stand 30 px apart and the tabs 18 px further from the wordmark; at 1100 px and narrower both close up to 20 px, so the bell keeps its room beside a 180 px command well in a 960 px window. The bell and the account are one group, 8 px apart.
- **Hero:** a two-column grid, the text column flexible and the cover column `clamp(220px, 21vw, 300px)`, 48 px apart. The text starts at `clamp(88px, 13vh, 112px)` from the top, so it clears the top bar on short windows. Inside the text column the rhythm is 18 px (word to lead), 26 px (lead to actions), 22 px (actions to moods); actions are 12 px apart, chips 8 px. The actions are the primary pill, then the 54 px rounds (next, «не то», the sliders round that opens the desk); the learning badge follows the five mood chips on their row while the selection is still learning.
- **Home grid:** three columns at 400 : 520 : 344 with 32 px gaps («Продолжить», «Лайки», «Плейлисты»). At 1179 px and narrower it becomes two columns with a 40 px row gap: resume and playlists on top, likes across the full width below.
- **Home below the grid:** SoundCloud's rows, then «Лента», on ground at the 56 px gutter. The first shelf's title sits 40 px under the grid; shelves are 40 px apart, as on «Всё»; «Лента» comes 40 px after the last shelf, its rows 12 px under its title, and the page ends 56 px under the feed.
- **Sections:** an 18 px gap from the section title to its content (12 px for track lists, whose rows carry their own padding). Track rows are 50 px tall.
- **Library page:** no side column. The light spans the full width (a 480 px box, the ribbon 420 px tall from 24 px down), and the content sits on it at the 56 px gutter: «Библиотека» from `clamp(88px, 13vh, 104px)` with 24 px below it, then the actions row (the white shuffle pill, then the 340 px filter well, 12 px apart; the row ends there), then the section chips (8 px apart, 32 px below), then the content.
- **Diary page:** the library's page on the same light, with no rail and no face. «Дневник» from `clamp(80px, 13vh, 104px)` at `min(108px, 12.5cqi, 15vh)`; the lead 18 px under it (max 60ch); the facts row 22 px under that (8 px apart; it starts with the «Дни» / «Статистика» view chips); then 14 px to the sticky row (the 340 px find well, then the day strip taking all the rest, 12 px apart, no jump round; in «Статистика» the period chips instead). Days are 36 px apart (the first 24 px under the sticky row, which keeps 12 px of its own below), each header 12 px above its parts, parts 12 px apart. At 700 px tall or less the header tightens so plays show in the first view: lead 10 px under the word, chips 14 px under the lead, 6 px to the row, the first day 16 px under it. A day picked on the strip scrolls in leaving 156 px for the top bar and the stuck row; the day on screen is the last whose top has passed 220 px.
- **Day strip:** one column per day, newest at the right, as many days as fit up to 31 at 30 px a column (26 px wide, 4 px apart). Below three weeks at that width the columns narrow (to 20 px) to keep 21 days; only below that do days drop off. A 1 px divider (white at 12 %, 30 px tall, 4 px either side) stands before each Monday.
- **Search page:** the library's page without a rail, on the same light (see The Answer First Rule): the fitted title from `clamp(88px, 13vh, 112px)` with 24 px below it, one lead line 18 px under it and its actions 26 px under that (12 px apart); a found artist's circular face sits at the right, 40 px from the text. Then the sticky actions row holds the kinds (chips 8 px apart), and the results start 20 px below it. «Всё» is one shelf of the ten best tracks as two columns of rows (32 px apart, five rows each, read down the first column), then shelves of albums (the found artist's own first), playlists and people (people from 150 px). A kind opened in full is a 164 px tile grid, or for tracks a 240 px filter column beside the windowed list, 32 px apart. Choosing a kind scrolls back to where the results start if the page has passed it, leaving 136 px for the top bar and the stuck chips. Results page in by offset (40 tracks, 30 tiles at a time) when the end of the list is within 1 200 px. An artist or playlist opened from the results takes the page's place with a «Поиск» back link, and coming back lands where the results were left.
- **Shelves («Всё»):** one shelf per section, 40 px apart, title 18 px above its row. A shelf is exactly one row of as many items as fit the width, at least 168 px each with 18 px gaps; it never scrolls sideways and never wraps. Its title opens the whole section.
- **Walls (a section in full):** track covers in columns of at least 196 px (six across a 1440 px window), 24 px apart across and 28 px down, the caption included in each row. Playlist, person and station tiles use a 164 px minimum grid with 18 / 20 px gaps.
- **Opened playlist or person:** a back link, the fitted name with its lead line, and the face at the right (`clamp(180px, 20cqi, 240px)`, 40 px from the text, bottoms aligned). The face hides when the content column is narrower than 768 px; the name then takes the full width.
- **Sticky actions:** the actions row (the library's, the diary's find well and day strip, or search's kinds) sticks 68 px from the top, under the top bar, and spans the full width; once the page has scrolled past it, it grows the top bar's backing (ground at 80 %, strong blur) over 200 ms.
- **Page overlay:** a pointer-transparent layer over the page area (from the window's top to the player bar) that does not scroll; only its own controls take the pointer. It stands above the page and above the top bar and the stuck row (z 21 over their 20), and under «Что не так», «Уведомления», «Сообщения», the queue, the key help, the desk (40–45) and the floating menus (50). What a long list keeps at the window's edge lives here: the month handle in a 30 px strip at the right edge from 76 px under the top to 84 px above the player bar, and the jump round 8 px from the right edge and 20 px above the player bar, inside the 56 px gutter and 8 px clear of the wall.
- **Player bar:** three columns: now playing at `clamp(180px, 24vw, 320px)`, the transport with the waveform taking all remaining width, then secondary controls and a 92 px volume slider; column gaps `clamp(16px, 2.2vw, 30px)`. At 1100 px and narrower the now-playing column is a fixed 180 px and the volume slider 72 px, so the waveform keeps its room; while the selection plays, the right-hand controls also tighten to 6 px apart, and the separator, the disabled lyrics round and the disabled shuffle step out.
- **Sheets over the player:** the queue floats 16 px from the right edge and 12 px above the bar (`bottom: 96px`), `min(430px, 100vw − 32px)` wide and `min(660px, 100vh − 180px)` tall, so it never reaches under the top bar. The key help spans the full width directly on top of the bar (from 84 px up), 32 px side padding, its keyboard at the left and its text 36 px to the right; its key map is one column, two from 1100 px. «Настроить подборку» takes the key help's place and material: full width directly on top of the bar, 22 / 32 / 26 px padding, up to 76 px from the window's top (the top bar's line) and scrolling inside beyond that. Its header row (title, learning badge, × at the far end, 14 px apart) sits 18 px above three columns at 1.15 : 1 : 0.85 with 32 px gaps; at 1179 px and narrower they become two, the balance column spanning both with its strip of covers 12 across in one row, the sources and «Что подборка знает о тебе» side by side below. Only one shows at a time: the queue and the desk take turns (opening one closes the other), and while the key help is open either steps aside and comes back after.
- **Command line:** centred across the window, `max(76px, 13vh)` from its top (under the top bar's line) and `min(640px, 100vw − 64px)` wide. It grows with what it lists and is never taller than the window minus 104 px below it, so it stops above the player bar; beyond that only its list scrolls, while the 60 px field and the 42 px foot stay. The list has 6 px side padding, and caps what it shows per group (five commands, six tracks, four places, eight from SoundCloud).
- **Full-screen states** (sign-in, unreachable): the same light centred vertically, content capped at 1100 px, scrolling instead of clipping in a small window, the disclaimer pinned at the bottom.

### Named Rules
**The Windowed Wall Rule.** A wall that can hold thousands of covers keeps only the rows near the screen in the page (two rows of overscan), all rows one fixed height, so 5 000 likes scroll and filter as lightly as one screen. When a like changes, only the covers in the page move (see Cover Motion); the rest are simply in their new places when they come in. Loading walls show quiet `panel` tiles in the wall's own rhythm.

**The One Row Shelf Rule.** A shelf shows one row that fits the window and nothing more; the rest is one click away through its title, never behind a sideways scroll. A shelf whose rest has no page of its own (SoundCloud's rows on the home page) unfolds it in place under the same title, and the title folds it back.

**The Answer First Rule.** A search leads with what it most likely means. An artist becomes the page's hero (name, face, «Радио артиста») only when SoundCloud ranks a same-named account in its top three people and that account is verified or has 5 000+ followers; otherwise the query itself is the title and the tracks are the answer. While typing, a name that starts with what is typed (from three letters) will do. A namesake never takes the hero.

**The Every Name Opens Rule.** An artist's name or face, wherever it is shown (a tile, a row, the player, the home screen, a playlist's lead, the search hero), opens that artist's page: in place of the results while searching, else in the library. A name inside a row or card that plays sits above the row's own play target, so the rest of the row still plays.

**The Read First Rule.** Found tracks are rows, not covers: a found title is read before it is played, and re-uploads come with long, messy names that a caption under a cover cuts short. The wall of covers is for music you already know (the library).

**The Strip Keeps Three Weeks Rule.** The diary's day strip narrows its columns before it shows fewer than 21 days, so the last three weeks are always one glance; it never scrolls sideways.

**The Counted Choices Rule.** A filter offers what the results actually hold. The genre list is the search's own genres as SoundCloud counts them, each with its count, counted with the other filters but not the genre, so a choice never empties the list by surprise; a chosen genre stays listed even when the counts stop naming it. Totals on chips and titles are SoundCloud's estimates and are shown as such, never padded.

## Elevation & Depth

Depth is tonal and luminous, not shadowed. Surfaces step up from ground (`ground` → `dock` → `panel` → `panel-hover`), and the only real "height" is the light: blurred ribbon bands blended with `screen`, covered by film grain at 45 % overlay so the gradients never band. The ribbon's box fades out at its top and bottom 16 %, and a 120 px gradient into ground closes the hero, so the light never shows an edge.

### Shadow Vocabulary
- **Floating menu** (`box-shadow: 0 18px 40px -16px rgb(0 0 0 / 0.8)`): popovers that float over content (the account menu, the command line, «Что не так», the «Вход устарел» sheet, «Уведомления», the diary's «Сколько хранить» and «Где ты»), together with a `line` border.
- **Hero cover** (`box-shadow: 0 30px 60px -24px rgb(0 0 0 / 0.8)`): the large cover in the hero, so it lifts off the light.
- **Opened face**: the face beside an opened playlist or person, and a found artist's face on the search page, use the hero cover shadow; they are that cover's twins.
- **Play round over a cover** (`box-shadow: 0 10px 30px -10px rgb(0 0 0 / 0.8)` on the 56 px round of a track tile, `0 10px 24px -10px rgb(0 0 0 / 0.8)` on the 44 px round of a playlist or station tile): the white round floats over artwork.
- **Inner rim** (`box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.16)`): the edge of smoky buttons, chips and the filter well on the light, the day on screen in the diary's strip, and of the rounds on a cover. It is an edge, not a lift.
- **Sheet over the player**: the queue uses the floating-menu shadow; the key help and «Настроить подборку», which rise from the bar's full width, throw it upward (`box-shadow: 0 -24px 60px -20px rgb(0 0 0 / 0.8)`).
- **Slider knob** (`box-shadow: 0 4px 14px -4px rgb(0 0 0 / 0.7)`): the white knob of the desk's balance slider, a small lift so it reads over its fill.
- **New-track ring** (`box-shadow: 0 0 0 2px` in `glow-1` at 70 %): a cover in the desk's strip that comes from the new side (stations, related), and its legend tag at 1.5 px. A ring in the music's colour, not a lift.
- **Dragged row** (`box-shadow: 0 18px 40px -12px rgb(0 0 0 / 0.85)` with the inner rim): the ghost of a queue row held by its grip, on `panel-hover`, floating over the list.
- **Key edges** (`inset 0 -1px 0 rgb(255 255 255 / 0.06)` on a keycap; `inset 0 -2px 0` in `glow-1` at 70 % on a drawn key that does something): a bottom edge, not a lift.
- **Status ping** (`box-shadow: 0 0 0 6px` in `glow-1` at 35 %, widening to 14 px as it fades, with a 1.08 scale, over 900 ms): the status button when an action fails. A ring that fades, not a lift; none under reduced motion.
- **Now playing ring** (`box-shadow: 0 0 0 3px var(--glow-1)`): the cover of the playing track on a wall or shelf. A ring in the music's colour, not a lift.
- **Dimmed window** (ground at 56 % with a 2 px backdrop blur): the whole window under the command line, the player bar included, so the line is the one lit thing. It is the only scrim in the app, and it is a dimming, not a shadow: it fades in over 160 ms (none under reduced motion), and a press on it closes the line.
- **Float over the page** (`box-shadow: 0 12px 30px -12px rgb(0 0 0 / 0.8)`, 0.85 on the jump round, always with the inner rim): the month bubble and the jump round, which hang on the page overlay over covers, not on the light. They are frosted glass: a dark fill at 82–84 % (`rgb(22 22 26)` / `rgb(26 26 30)`) behind a 20 px backdrop blur with saturate 1.4.
- **Handle halo** (`box-shadow: 0 0 0 1px rgb(8 8 10 / 0.35)`): the month handle's white bar, so it holds an edge over a white cover. An edge, not a lift.
- **Arriving ring** (a 2 px conic ring 1 px outside the jump round, `glow-1` for what has arrived over white at 10 % for the rest): how much of a list is in while it still loads. A ring in the music's colour, not a lift.
- **Text on light** (`text-shadow: 0 10px 50px rgb(0 0 0 / 0.35)` on display, `0 2px 16px rgb(0 0 0 / 0.4)` on the lead): keeps type readable whatever colour the light takes.

### Named Rules
**The Tonal Step Rule.** Cards and tiles are flat panels; they never get a drop shadow. A shadow means the thing is floating over other content (a menu, the command line, a sheet over the player, a dragged row, a white play round over artwork) or is the hero cover and its twin, the opened face.

**The Still Corner Rule.** What a long list keeps at the window's edge (the month handle, the jump round) is drawn on the page overlay, so it never scrolls away with the page, and it is frosted glass with the float shadow, not smoke: it floats over covers, not on the light.

**The Grain Over Light Rule.** Any surface that shows the ribbon also carries the grain overlay.

**The Cheap Light Rule.** The ribbon redraws at about 30 fps while playing and 15 fps while paused, paints into a canvas a quarter of its drawn size (the light is all soft edges, so stretching it costs nothing visible), stops when it is off screen or the window is hidden, and does not animate at all under reduced motion. Mood changes ease in over roughly half a second.

## Shapes

Everything is round. Interactive controls are full pills or circles; containers use large soft radii that shrink as they nest: hero cover and an opened playlist's face 26 px, cards, the diary's part blocks and empty panel, the sheets over the player, the mini player's body, the command line and the panels under the top bar's right end («Что не так», «Вход устарел», «Уведомления») 22 px (the key help and the desk only at their top corners), tiles and section notices 18 px, popovers (the diary's two panels too) and the cards inside «Что не так» 16 px, artwork inside a card 14 px, track covers on walls and shelves, inner controls, menu items, row highlights, mosaics, a comment's quote and the mark over the waveform after a restart 12 px, filter choices and the icon wells of the desk's sources and the command line's rows 10 px, list thumbnails and the command line's covers 9 px, badges and the day strip's columns 8 px, keycaps and drawn keys 7 px, the Go+ chip on a cover 6 px. The month bubble is a 38 px capsule (19 px corners) and the month handle's bar a 5 × 44 px rounded strip (3 px corners); the jump round is a circle. People are always circles: a followed or found artist's tile, an opened or found artist's face, an artist in the command line, and a face in the inbox. The bell is a 38 px circle. Progress tracks, waveform bars, the diary's heard-bars and the desk's artist bars are 4 px and 2 px rounded strips, the balance slider's rail a 6 px one; the learning badge's marks are 4 × 10 px rounded bars; the day strip's bars are 10 px wide with 3 px top corners. Mosaics clip four covers into one rounded square. The mark is a single rounded stroke: one swell of a sound wave.

## Components

### Buttons
Confident and soft: big pills, quick spring on press.
- **Shape:** full pill or circle (9999px).
- **Primary:** white fill, ink text, Manrope 800 at 16px, 54 px tall with an icon on the left. One per region; it is the action the screen exists for («Слушать подборку», «Войти через SoundCloud»).
- **Hover / Active:** scales to 1.03 on hover and 0.97 on press over 150 ms; disabled drops to 50 % opacity and stops scaling.
- **Round secondary:** 54 px circle (or a 54 px pill with a label), smoke fill with the 1 px inner rim, white icon; hover deepens the smoke. Used beside the primary pill on the light. A round that opens a sheet (the hero's sliders round, «Настроить подборку») keeps the deeper smoke while it is open.
- **Player play:** a 44 px white circle with ink icon; scales to 1.05 / 0.95.
- **Icon button:** 32 px circle, no fill, `fg-muted` icon that goes to `fg` on hover. Controls that do not work yet are disabled at 40 % with a title saying "скоро", never hidden behind fake behaviour.
- **Mode round:** an icon button that is a mode (shuffle, repeat). On, its icon is `glow-1` with a 4 px `glow-1` dot just under it; off, it is a plain icon button. «Больше такого» in the player is a mode round too: once pressed on the playing track it stays `glow-1` with the dot until the track changes. A round that opens a panel (the queue, the desk's sliders round) instead sits on a white-10 % circle with a white icon while the panel is open.
- **Quiet text button:** «Все» and «Ещё раз»: muted bold text, or a 32 px white-10 % pill.
- **Focus:** a 2 px `glow-1` outline at 3 px offset everywhere.

### Chips
- **Style:** 36 px pills, smoke fill with the inner rim and a 6 px backdrop blur, Manrope 700, white at 90 %.
- **State:** the selected mood turns solid white with ink text and drops the rim. One is always selected. «Любимое» and «Незнакомое» pin the desk's balance to its ends.
- **Section chips:** the library's sections («Всё», «Лайки», «Плейлисты», …) in the same material, each with its count after the name in label figures at 55 %, filled in as each list arrives; sections that are made, not stored (stations, history) carry no count. The current section is white. They navigate (`aria-current`), they are not toggles.
- **Setting chips (diary):** «Хранить всегда» and «Свет и темнота: Москва» in the same material, a 16 px icon before the words and a 15 px chevron at 70 % after; they open a panel (`aria-expanded`), and while it is open the smoke deepens. A place guessed from the time zone adds «· по часовому поясу» at 60 %. Disabled at 50 % until the settings are read.
- **View chips (diary):** «Дни» and «Статистика» at the start of the diary's facts row, in the section chips' material; the current one is white (`aria-current`). A 1 px rule (tint at 16 %, 24 px tall, hidden on a phone) stands between them and «Только на этом компьютере».
- **Period chips (diary stats):** «Неделя», «Месяц», «Год», «Всё время» in the sticky row in place of the find well and the day strip; the chosen one is white (`aria-pressed`). The view and the period are kept while the page is away.
- **Kind chips (search):** «Всё», «Треки», «Люди», «Плейлисты», «Альбомы» in the same material and the same count anatomy; the counts are SoundCloud's totals for this search.

### Cards / Containers
- **Corner Style:** 22 px for cards, 18 px for tiles.
- **Background:** `panel`, lifting to `panel-hover` on hover over 150 ms.
- **Shadow Strategy:** none (see The Tonal Step Rule).
- **Border:** none.
- **Internal Padding:** 16 px for cards, 10 px for playlist tiles.
- **Empty states** use the same panel with muted 13.5px text that says exactly why. **Failed** parts do not: they keep their own shape (see Held Part), and what to do about them lives in «Что не так».

### Inputs / Fields
- **Style:** veil fill (white at 7 %), no border; the token field is 44 px with 12 px corners. The top bar's well looks like a field but is the command line's door (see Command Well).
- **Focus:** fields show the `glow-1` outline. The caret is `glow-1`. The command line's own field shows no outline: it is the only thing that can hold the focus there, and its search icon turns `glow-1` once there is text.
- **Filter well (on the light):** the same 40 px, 20 px-radius well, but smoke with the inner rim (see The Smoke On Light Rule); on focus the smoke deepens. Inside, after the text: the match count while filtering («120 из 1 312») and a 28 px clear round once there is text. ⌘F / Ctrl+F jumps into it; Escape empties it.

### Navigation
- **Style:** four text tabs in the top bar — «Главная», «Библиотека», «Мои файлы», «Дневник» — Manrope 700 at 15px, 38 px pills (on a phone the same four in the tab bar, «Мои файлы» with `FileMusic`).
- **States:** muted at rest, white on hover; the current tab gets a white-10 % pill and white text. While the search page is open no tab is current; pressing a tab leaves the search.
- **Top bar:** transparent over the light, growing an 80 % ground backing with a strong backdrop blur once the page scrolls more than 8 px. The whole bar is a window drag region. From the left: the mark and wordmark, the tabs, the command well, the status button (only while something is wrong), then the bell and the account, 8 px apart (see Inbox Round).

### Account Menu
The avatar opens a 240 px floating menu, kept light since 2026-12-07: the name and plan, then 40 px rows (an 18 px icon, a label, and what the row does on its right): «Настройки» with its keycaps (⌘ , / Ctrl ,; none on a phone), the **Тема** choice row as a quick switch (a small well, tint 6 %, fully round, 2 px inside, holding 28 px rounds — moon, sun, screen — where the chosen one is a pill), and «Выйти из аккаунта». Everything else that used to live here (the key help, «Хранилище», real names, the link trap, the Dock icon, the language) is on the settings page.

### «Настройки» (Settings Page)
A page of its own, in the diary's world: the light (`PageLight`), «Настройки» in the diary's display size (`min(108px, 12.5cqi, 15vh)`) from `clamp(80px, 13vh, 104px)`, the 17px lead 18 px under it, then 22 px to the sticky actions row holding the sections as chips (the library's section-chip material with a 16 px icon before the name; the chosen one white, `aria-current`). The chosen section's groups follow, 16 px apart, at most 960 px wide.
- **Group:** a `panel` card, 22 px corners, 20 px side padding (16 on a phone), its title in Unbounded 700 at 15px; the desk's own columns (the equaliser, levels and transitions) sit in untitled groups because they carry their titles.
- **Setting row:** the name in Manrope 800 at 14.5px, one plain line under it in 13px faint (at most 62ch), the control at the right (under the words on a phone, or when it needs the width — the sleep timer, the project links); rows are split by 1 px tint-6 % rules.
- **Controls:** the 38 × 22 px switch (the sound desk's), the choice well (tint 6 %, 20 px corners, 4 px inside, 32 px pills; the chosen one white with ink text; arrows move the choice), the balance slider, the language menu, and quiet 34 px pills (white at 8 %, 14 % on hover) for actions («Показать», «Стереть», «Настроить подборку»). The language menu is one 40 px pill in the well's tint (10 % on hover and while open): a 15 px `Languages` sign, the chosen language by its own name in white 13.5px 700, a chevron that turns over while open; it drops a 240 px panel in the diary panels' material, lined up with the pill's right edge — «Язык» in Section type over 40 px rows, every language by its own name (never translated, marked with its `lang`), the chosen one white at 10 % with a 17 px `glow-1` check. The chosen row takes the focus, arrows move, a press picks and closes; Escape or a press outside close it and give the focus back to the pill. A question asked in place («Стереть дневник», «Сбросить настройки») turns the row's line into the question and its control into a white pill and a quiet «Не надо».
- **Sections:** Внешний вид · Звук и воспроизведение · Хранилище и приватность · Окно и клавиши · (ИИ) · О приложении. A section that breaks keeps its shape as two quiet panels (see The Kept Shape Rule); the chips still lead to the others.
- **«О приложении»:** the mark at 40 px in `glow-1` with «Cloudify» in Unbounded 800 at 26px and the version beside it, the disclaimer in 14.5px 800, then the project's pages as quiet pills.

**The One Place Rule.** A setting has one store and may have several doors: the page shows the same store the sound desk, the diary's chips or the player's «⋯» change, so they can never disagree. The page never keeps a copy of its own.

### Command Well
The top bar's one field is the command line's door, not a search box of its own. It is a button in the veil well's shape: 340 px (down to 180 px in a narrow bar), 40 px, 20 px corners, a 20 px search icon, then what the search page last searched in white, or «Команда, трек, раздел» in muted while nothing is searched, and the keyboard hint («⌘K», «Ctrl K») at the right. Hover brightens it to white at 10 %. Pressing it opens the line with that search in its field, selected, so typing replaces it.
- **Where the suggestions went:** the field's own list is gone. SoundCloud's completions, the artist and tracks found at once and «Искать «…» на SoundCloud» are now the last group of the command line, «На SoundCloud»; the recent searches are its empty state's «Недавние поиски».

**The One Door Rule.** The window has one field to type into from anywhere, and it is the command line: the top bar's well and ⌘K / Ctrl+K open the same line, and a search on SoundCloud starts there. No page grows a second search box of its own; a page's filter well finds only inside that page.

### Command Line
One line in the middle of the window for everything the app can do and everything that is yours, with SoundCloud last. It is a dialog in the floating-menu material: `panel`, `line` border, 22 px corners, the floating-menu shadow, over the dimmed window (see Elevation & Depth). Where it sits and how tall it may grow is under Layout.
- **Field (60 px):** a 22 px search icon (muted, `glow-1` once there is text), the field in Manrope 700 at 17px white with «Что сделать или включить?» in muted while empty, and a small Esc keycap at the right; a `line` rule under it.
- **Groups:** each named in 12.5px faint 800 (12 px in, 12 px above, 6 px below its rows), no rules between them. Typed: «Команды», «Твои треки», «Перейти», ordered by their best answer, then always last «На SoundCloud». A number answers at once and leads «Команды» («Громкость 30 %», «Перемотать на 1:30»). Empty: «Недавнее» (the last four things run), «Сейчас» (what fits the moment), «Недавние поиски» (three, then the row «Забыть недавние поиски» with its × icon and a faint line that they are kept only on this computer; pressing it leaves the line open).
- **Rows:** 48 px (52 px for a track), 10 px side padding, 12 px corners, a 36 px lead, 12 px between parts; muted at rest, and the active row (pointer or arrows) white at 6 % with white text. The lead is a 36 px veil icon well (10 px corners, an 18 px icon) that turns `glow-1` on `glow-1` at 15 % while its row is active, or a 36 px cover (9 px corners; a person round). The title is 14.5px 800 on one line with its full text as a tooltip; under it a 12.5px faint line (a track's artist and how it is yours, «Артист · N подписчиков»). At the right, in 12.5px faint figures: a command's state («сейчас вперемешку», «80 %») and its small keycaps; a track's Go+ chip and duration.
- **Matched letters:** white over a 2 px underline of `glow-1` at 60 %, in the title and a track's artist; a SoundCloud completion shows the typed part as typed and the rest in white 800 instead.
- **Without a network:** what is yours is still found. A row that needs SoundCloud stays in its place, its lead and title at 55 %, and carries a «нужна сеть» badge (22 px veil, 8 px corners, a 12 px `WifiOff`, 11px 800 muted) instead of its keys or duration. A row that cannot run for another reason (a track this app cannot play, a place past the end of the track) is dimmed the same way without the badge.
- **Notes in the list:** a keyboard layout read the other way says so first, in 12.5px muted bold after a 15 px `glow-1` keyboard icon («Похоже на другую раскладку — ищу «…»», the meant text in white 800). When only SoundCloud answers, a 13px muted line says nothing of yours matched. Nothing at all: «Ничего не нашлось» in 15px 800 over a muted 13.5px line saying where it looked and that typos and the other layout do not matter.
- **Foot (42 px):** a `line` rule over it, 12px faint bold, announced politely. At the left where it looks, after a 15 px icon: «У тебя и на SoundCloud» (laptop) or «Без сети — ищу у тебя на компьютере» (`WifiOff`). At the right, 12 px apart: the arrows' caps, Enter with what it will do to the active row («сделать», «открыть», «включить», «искать»), ⌘Enter / Ctrl+Enter «следующим» when the active row is a track, Esc «закрыть». When a row cannot run, the whole foot says why for 4.5 s in white after a 15 px `glow-1` `TriangleAlert`, and the row stays active.
- **Keyboard:** the field keeps the focus and the keyboard the whole time; a press inside the line never takes it away, and Tab stays put. Arrows walk every row across groups and wrap; Enter runs the active one; ⌘Enter / Ctrl+Enter puts a track right after the playing one; Esc, ⌘K / Ctrl+K again or a press on the dimmed window close it, and the focus goes back where it was. «Громче» and «Тише» run and leave the line open so they can be pressed again. What was run lately comes up sooner the next time.
- **Motion:** the dimmed window fades in over 160 ms; the line comes 6 px down from above at 98.5 % scale over 180 ms on `cubic-bezier(0.2, 0.8, 0.2, 1)`. While typing, rows that stay slide to their new place in 140 ms on the same curve instead of blinking, and new rows fade in over 110 ms. None of it under reduced motion.

**The Honest Network Rule.** The command line searches only what is already on this computer, so it never needs a network to find what is yours. What needs SoundCloud is never hidden or faked while offline: it stays listed with «нужна сеть», pressing it says in the foot why it cannot run, and the foot always says where the line is looking. SoundCloud's answers are shown only for what is typed now, never an older answer kept while the next is asked.

**The Teaching Keys Rule.** A command that has a key shows its keycaps at the right of its row, and the foot names what Enter will do, so the line teaches the hotkeys it stands in for.

### Filter Column
The track filters beside the full list, like soundcloud.com's, in Cloudify's material: one 240 px `panel` with 22 px corners and 14 px padding, sticky 140 px from the top (under the top bar and the stuck chips) and never taller than the window above the player, scrolling inside itself.
- **Groups:** «Жанр», «Длина», «Когда добавлен», «Лицензия», each named in 12.5px faint bold, 12 px apart.
- **Choice rows** (genre, licence): 34 px, 10 px corners, bold 13.5px muted; hover white at 6 %, on white at 10 % with white text and a `glow-1` check. Genres carry their count in faint 12px figures (see The Counted Choices Rule); the first row is «Любой» / «Любая». Loading genres are quiet bars.
- **Pills** (length, when added): 30 px pills, white at 6 %, bold 13px muted, 6 px apart; the chosen one is white with ink text. The first pill is «any»; pressing a chosen pill lets it go.
- **Go+ switch:** a 40 px row «Только Go+» with a 36 × 22 px track (white at 16 %, `glow-1` when on) and a 16 px white knob.
- **Reset:** once anything is chosen, a 32 px white-10 % pill «Сбросить фильтры» closes the column.
- Choosing a filter shows «Треки» in full; the list's count then reads «нашлось N».

### Track Tile
A track as its big cover: square, 12 px corners, `panel-hover` while loading. The title (Manrope 800, 14.5px) and the artist (muted 13px, a link to the artist) are always shown under it, never only on hover.
- **Hover / focus anatomy:** the cover scales to 1.04 over 300 ms; a black veil at 35 % comes up; a 56 px white play round appears in the centre (pause when it is the playing track); a heart round and a «…» round (36 px, deep smoke with the rim) rise 4 px into the bottom-right corner. The heart answers its press: it swells to 1.28 as it fills (420 ms) and gives to 0.78 as it empties (300 ms), on `cubic-bezier(0.2, 0.8, 0.2, 1)`; none under reduced motion. All of it also shows on keyboard focus, and stays while the menu is open. The veil and play round are pointer-transparent: the cover itself is the play button.
- **Now playing:** the cover gets the `glow-1` ring, a small `AudioLines` round at the top right (dimmed when paused), and the title turns `glow-1`. A liked heart is filled `glow-1`.
- **Go+ preview:** a «Go+ · 30 с» chip at the top left of the cover.
- **Unplayable:** the cover drops to 35 % and its caption to 45 %, the cover is disabled and shows no play round, and the second line is the reason (faint) instead of the artist.

### Shelves
A section on «Всё» is a shelf: its title in Section type, the count in faint label figures, and a chevron, all one button that opens the whole section; on hover the chevron moves 2 px right and turns white. Under it, exactly one row of track tiles or of playlist, person or station tiles.
- **Unfolding** (SoundCloud's rows on home): the same title is a disclosure (`aria-expanded`). Pressed, its chevron turns to point down (90°, 150 ms; on hover it nudges 2 px down instead of right), the first row stays exactly where it was and the rest of the row comes in under it in the same columns, 20 px apart; pressed again, it folds back to one row.

### SoundCloud's Rows (home)
Under the home grid, the rows of SoundCloud's own home page, in SoundCloud's order, each a shelf (see Shelves) of playlist tiles at 168 px minimum: the row's name (see The Own Words Rule), how many playlists it holds in faint label figures, the chevron. Under each tile's title its size, «50 треков». A tile opens the playlist page, in the library like any name pressed on home; its white round plays the playlist straight away (a spinner while it starts). SoundCloud's own playlists («Тренды по жанрам»: one per genre) look and behave exactly like any playlist; their face is the single cover the website calculates for them, since SoundCloud sends their tracks bare and there is nothing to make a mosaic from. The title unfolds the whole row in place.
- **Loading:** two quiet shelves: a 240 × 19 px `panel` bar for the title, then a row of `panel` tiles. **Failed:** the held part over the same shapes. **No rows from SoundCloud:** nothing at all; the feed moves up.

**The Own Words Rule.** SoundCloud names its rows in English; a row it is known to send carries a Russian name («Артисты, за которыми стоит следить», «Кураторские подборки», «Тренды по жанрам»). A row is known by its URN, or by an English title that has a plain translation («Made for …» → «Собрано для тебя»), so a name is never wrong. A row nobody has seen yet keeps SoundCloud's own title rather than a guessed one, and the playlists keep the titles SoundCloud and their curators gave them, genre names included.

### Genres (home)
Under SoundCloud's rows, before the feed: a shelf «Жанры» (see Shelves, unfolding) whose content is genre chips, not tiles — 40 px pills in the Chips material (smoke, inner rim, Manrope 700 15px, white at 90 %, the smoke deepening and the text turning white on hover), wrapping 8 px apart. Folded it shows the fourteen most listened (eight on a phone); the title unfolds all 36 in place. A chip opens the Genre Page. The names are ours (The Own Words Rule): «Хип-хоп и рэп», «Хаус», «Фонк».

### Genre Page
A genre or tag opened from a chip, a track's genre or tag, or the command line: the Opened Item Header with the genre's name fitted big, the lead «Жанр SoundCloud · 7 628 287 треков» («Тег SoundCloud» for a tag outside the catalogue; the count once SoundCloud has said it), and, when the genre has a trending playlist, that playlist's calculated cover at the right (the light keeps the room's colours). The sticky actions are the white «Слушать» and the shuffle round; both play the open tab as far as it has come in, and that queue takes in every page that scrolls in after. Then the tabs as section chips — «В тренде» (only for a genre SoundCloud keeps trends for), «Новое», «Популярное» — 24 px above a wall of covers that pages in two screens before its end (six quiet tiles while the next page comes). It opens on «В тренде», else «Популярное», else «Новое» for a tag in another script, whose «Популярное» says in a note that SoundCloud finds popular tracks only by Latin tags. Empty: a note in plain words; failed: the held part over the wall's shapes.

### Phone Layout
Below 640 px the window is a phone (`phone:` classes; nothing changes on a wider window). The top bar shrinks to 56 px under the status bar: the mark alone, a round search button in place of the command well, the status button, the bell and the account. At the bottom, a 64 px mini player (cover, title and artist, play, next, a 2 px progress line along its top; pressing the track opens «Сейчас играет»), and under it, at the very bottom over the gesture bar, the sections bar: three icons with their names, the current one on a white-10 % pill. Sheets rise from above both and run full width in one column; drop panels keep a 16 px gutter. «Сейчас играет» stacks: the cover, the title with the heart and download beside it, the waveform, the transport with a 64 px play, then a row of lyrics, «не то» / «больше такого» and the queue. The huge display words stay huge (up to 56 px), the hero's actions wrap, chips and the diary's day strip scroll sideways, walls hold two covers a row. On a screen without hover (`touch:`), what a pointer would reveal — the heart and «…» on a cover, a playlist's play round, the queue's grip — is always shown. Android's edge-to-edge insets come in as `--safe-top` / `--safe-bottom`. The keyboard help is not offered on a phone.

### Motion: Coming and Going
Everything that comes in leaves the way it came, a little quicker and with an ease-in (`cubic-bezier(0.4, 0, 1, 1)`): a panel that dropped in rises 6 px and fades (140 ms), a sheet that rose sinks 8–20 px and fades (150–180 ms), the command line lifts 4 px (140 ms), «Сейчас играет» shrinks to 98.5 % and sinks (200 ms). `Presence` (`src/ui/presence.tsx`) keeps a closed panel on screen for that moment, marked `data-presence="leaving"` (or `data-leaving` on a portaled root), with nothing in it pressable; a panel that closes by its data going away keeps drawing what it showed (`useLast`).

Going somewhere else in the window — a tab, a page opened from a tile, a library section, a new theme or language — is a 200 ms cross-fade of the whole window (View Transitions, `src/ui/transition.ts`); where the webview has none it simply changes. A cover fades in over 260 ms when its picture arrives — over the picture it replaces when there was one (the player's cover on a new track), else over its quiet tile — and one already in the cache is simply there. A new track's title rises 4 px into place over 280 ms in the player bar, the hero and «Сейчас играет». Lists that replace their placeholders fade in over 220 ms. Round buttons, pills and chips give to 95 % under the pointer (110 ms) and let go at once. Under reduced motion none of this moves: panels go at once, nothing fades or presses.

### Cover Motion
How a wall or a shelf of track covers answers a like. Every cover keeps its own key, so the same track is the same cover before and after.
- **Leaving** (an unlike): the cover stays a moment in its old place as an inert ghost. Its colour drains first (grayscale 1, brightness 0.55 by 38 % of the way), then it shrinks to 0.82 and fades, 420 ms ease-in-out. Focus inside it moves to the cover that takes its place.
- **Closing up:** the other covers wait 140 ms, then slide to their new places over 420 ms on `cubic-bezier(0.2, 0.8, 0.2, 1)`; a cover that wraps to the row above travels there diagonally.
- **Arriving** (a new like, «Вернуть», a refused unlike): after the same 140 ms the cover opens its gap and grows in from 0.84, grey first (brightness 0.5–0.6), then in its colours, 520 ms on `cubic-bezier(0.16, 1, 0.3, 1)`. A cover taken back while still leaving simply turns round.
- **On a shelf:** what a new like pushes past the end slides 40 px right and fades (260 ms ease-in); what an unlike pulls in from beyond the end slides in from 40 px right (340 ms).
- **Reduced motion:** nothing travels. A leaving cover fades out (200 ms), moved covers show their change by fading from 0.35 to 1 (240 ms), arriving ones fade in.

**The Small Change Rule.** Only a small change moves: at most three covers out and in together, the rest in the same order. A filter, a page of likes arriving or another section is a new list and is drawn at once.

### Playlist, Person and Station Tiles
Things you open rather than play.
- **Playlist (and album):** an 18 px `panel` tile with 10 px padding, a 12 px-cornered mosaic, title and a faint line («38 треков», «Альбом · Artist»); lifts to `panel-hover`. The whole tile opens the playlist; a 44 px white play round rises into the cover's corner on hover or focus (a spinner while it starts) and plays straight away.
- **Person:** no panel at rest, a circular face, name and a faint line; hover shows the `panel` behind it. Opens the artist.
- **Station:** a playlist-style panel tile with the artist's face as a square cover; pressing anywhere plays the radio, and the white round shows it.

### Library Actions Row
The white shuffle pill («Перемешать все 1 574», which shuffles every like, not the loaded ones), then the filter well; the row ends at the filter. The way to the far end of a long list is the jump round in the window's corner (see Jump Round). On an opened item the pill is that item's own action («Слушать», «Радио артиста») with 54 px smoke rounds beside it. The row sticks under the top bar and grows its frosted backing once stuck.

### Jump Round
A long list's way to its far end and back, in the window's bottom-right corner on the page overlay, like the ↓ in a chat. A 40 px circle of frosted glass (see Float over the page) with a 20 px `ChevronDown` at stroke 2.2 in white at 85 % (white on hover, as the glass deepens). It rises in (from 10 px lower at 0.94, 200 ms on `cubic-bezier(0.2, 0.8, 0.2, 1)`) only on pages at least four screens long; in the top half it goes to the end, past the middle its chevron turns over (180°, 300 ms) and it goes back up. A press nudges the chevron 4 px down and back (260 ms), never the round, so it does not slip from under the pointer; none under reduced motion. While the list still arrives it wears the arriving ring, and once pressed toward the end it follows the end until the rest is in (a move of one's own lets go); its title then says «В конец списка — загружено N из M», otherwise it names its key («В конец списка (fn →)», «В начало списка (Home)»). Library sections, opened items and search have it; a page with its own way around leaves it out: the diary, which has its day strip.

### Month Handle
A long wall's way through time, as in Telegram's fast scroller, on the likes wall (each cover dated by when it was liked). Nothing shows at rest, and while it exists the window's own scrollbar is hidden: this is the one to take.
- **Strip:** 30 px wide at the window's right edge, from 76 px under the top to 84 px above the player bar, on the page overlay.
- **Handle:** a 22 × 52 px grip whose 5 × 44 px bar is white at 42 % with 3 px corners and the handle halo. Hover or focus grows the bar to 8 × 52 at white 90 % (150 ms); held, it fills `glow-1`.
- **Month bubble:** 30 px from the edge and centred on the grip, «Март 2024» in Manrope 800 at 15px white on frosted glass (38 px tall, 19 px corners, 17 px side padding, the inner rim and the float shadow), sliding 6 px in as it shows (200 ms; no slide under reduced motion). It can be grabbed like the handle and deepens to `rgb(34 34 40 / 0.9)` on hover or while held.
- **Waking:** scrolling wakes it; it rests 3 s after the last scroll and 1.5 s after the pointer leaves, never while hovered, held or focused. Asleep, a press on the edge only wakes it; awake, a press beside the grip brings the grip to the pointer, and dragging carries the page, the month changing as it goes.
- **Keyboard:** a vertical slider whose value reads as the month: ↑ / ↓ a month, Page Up / Page Down a year, Home / End the ends. Its keys are its own while it has the focus.

### Opened Item Header
A back link to the section it came from (32 px, white at 75 % with a chevron; a white-10 % pill on hover), then the fitted name, then one lead line (17px, white at 80 %, max 60ch) saying what it is and how much of it there is. On wide stages the face sits at the right: a playlist's mosaic with 26 px corners, an artist's face as a circle, both with the hero cover shadow. The page's light takes this face's colours. Someone else's playlist names its author in the lead, and the name opens them. On the search page the found artist's header is a way in: the fitted name (underlined on hover) and the face (lifting to 1.03) both open the artist's page.

### Artist Page
An artist opened from any name or face: the Opened Item Header with the lead «96 028 подписчиков · 52 трека · Москва» and the round face. The sticky actions are the white «Радио артиста», the play round for the popular tracks, the follow pill (54 px, smoke with the rim, «Подписаться» with a person-plus icon, or «Ты подписан» with a `glow-1` check; never on your own page), the link round, and one filter well that searches the open tab («Найти в треках»). Then «Закреплено», what the artist pinned (a row of track tiles, then a row of playlist tiles), when there is any; then the tabs as section chips («Популярное», «Треки» with its count, «Альбомы», «Плейлисты», «Репосты»; the open one white), 24 px above their content: tracks as a wall of covers, albums and playlists as tiles, reposts as their playlists' tiles over their tracks' wall. Choosing a tab empties the filter. Last, 48 px below, «Похожие артисты» as one row of faces.

### Playlist Page Actions
On an opened playlist or album, after «Слушать» and the shuffle round: for someone else's, a heart round (`glow-1` filled while it is in your library) and a repost round (`glow-1` while reposted); for any, the link round. Each answers at once and goes back, with the reason in «Что не так», if SoundCloud refuses (The Honest Unlike Rule, for every write).

### Track Page
A track opened from the player's title or the «…» menu takes the page the way a playlist or person does (the Opened Item Header: the fitted title, a lead with the artist as a link, the year, the genre and any state badge, and the square cover with 26 px corners at the right; the light takes its colours). The sticky actions are the white «Слушать» (or «Пауза» while it plays), then 54 px rounds for the heart, repost, the track's radio and the link, then what SoundCloud counted in faint 13px tabular figures, cut short before it crowds the rounds. Counts read short after a thousand («1,2 млн прослушиваний», «34 тыс. лайков»), the word always in its «many» form after «тыс.» and «млн».
- **Wave:** under the actions, the whole width: 3 px bars 2 px apart, 72 px tall at most, white at 22 %, the played part in `glow-1` while it is the track playing; the time under each end in faint figures. A press plays from that point (or moves there while it plays); pointing shows the time over the pointer. Above the bars, in a 28 px band, the 20 px round faces of timed comments stand over their moments (one per 26 px of width, the newest in each slot, ringed in ground so they read over each other); a face lifts 2 px on hover, says who and what as its title, and plays from its moment.
- **О треке:** the description in muted 15px at 1.6, line breaks kept, folding to six lines with «Показать всё»; the tags as 32 px white-7 % pills «#tag» that open the tag's Genre Page. The genre in the lead is a quiet link (underlined, white on hover) to its Genre Page too.
- **Shelves:** «Похожие» (track tiles in one row), «В плейлистах» (playlist tiles), «Лайкнули» and «Репостнули» (people at 150 px), each with a Section title and kept to one row; a shelf with nothing in it is left out, except «Похожие», which says SoundCloud found none.
- **Comments:** last, at most 860 px wide: a 36 px face (opens the person), the name in 14px 800, a white-7 % chip «на 1:23» in `glow-1` that plays from that moment, when in faint 12.5px, then the text in muted 14px with its line breaks. Newer first; the next fifty page in while scrolling. Your own carry a faint 12.5px «Удалить» after the when (underlined, white on hover); it reports in the player's notice with «Вернуть» and asks nothing first. A comment of your own still being sent stands at 55 % until SoundCloud takes it, and leaves if it refuses (the reason goes to «Что не так», the text back into the field). The count beside the title follows what was written and deleted here.
- **Comment Field:** above the comments (not for a file of this computer), in the same 860 px: your 36 px face, then a veil field with 12 px corners and the `glow-1` outline on focus, holding a textarea in semibold 14px («Написать комментарий…» in faint) that grows with its text up to 160 px, then scrolls. At its right, bottom-aligned as it grows: the counter in faint 12.5px tabular figures once fewer than 100 of the 1000 characters are left (a negative number in white 800 when over, and sending stops), the chip «на 1:23» while this track plays (whole tracks only, not a preview) — the moment typing began, `glow-1` on white-8 % when on, faint text when pressed off — and a 32 px white send round with an ink arrow (scales 1.05 / 0.95, 30 % while there is nothing to send). Enter sends, Shift + Enter breaks the line.

### Playlist Panels
The panels that change your own playlists drop from the control that opened them, in the diary panels' material (`panel`, `line` border, 16 px corners, 8 px padding, the floating-menu shadow, `drop-in`), 320 px wide, under the control or over it when the player bar is in the way; Escape, a press elsewhere, a resize or a page scroll close them. A title in Section type at 15px, one muted 13px line, then:
- **Новый плейлист:** a 40 px white-7 % field for the name (focused), two 40 px options «Видят все» and «Только я» (the chosen one white at 10 % with white text), and a full-width 36 px white pill «Создать» («Создать и добавить» when it is made for a track). The new playlist opens once it is made.
- **Добавить в плейлист:** «Новый плейлист…» first, a find field when there are more than seven, then your playlists as 40 px options with the count at the right in faint figures. A choice adds the track, closes the panel and says so in the player's notice.
- **Переименовать:** the name field, its text selected, and «Сохранить» (only once the name has changed).
- **Удалить «…»?:** says it cannot be undone and that the tracks stay, then «Удалить» (white) and «Отмена» (white-10 %) side by side.
On the library's «Плейлисты», a 36 px white-7 % pill «Новый плейлист» with a plus sits above the tiles; on your own playlist's page, after the link round, a pencil round (rename), a bin round (delete) and an up-down arrows round (order, its arrows in `glow-1` while on).
- **Order rows:** the arrows round swaps the wall for the tracks as the queue sheet's rows (56 px, the grip always shown in faint, brightening on hover; the thumbnail, title, artist link, duration and ×), at most 860 px wide, under one faint 13px line saying how; the filter steps aside meanwhile. Dragging by the grip and Alt+↑/↓ work as in the queue sheet, with the page scrolling near the visible edges; × or Delete takes a track out. A track's «…» in your own playlist also offers «Убрать из плейлиста». Taking out reports in the player's notice with «Вернуть» and is sent once that is gone (The Honest Unlike Rule); a new order is sent 1.5 s after the last move, and a refusal puts the page back with the reason in «Что не так».

### Command Line Link
A pasted soundcloud.com or on.soundcloud.com link, and nothing else, gives the line one row under «На SoundCloud»: «Открыть ссылку» with a link icon and the link as its second line. Enter opens what is behind it in place — a track's page, a person, a playlist — and a link that leads nowhere says so in «Что не так».

### Floating Track Menu
From a tile's «…» round: a 240 px `panel` with a `line` border, 16 px corners, 6 px padding and the floating-menu shadow, opening below the round or above it when the player bar is in the way. The first item opens the track's own page; «Добавить в плейлист…» turns the menu into the Playlist Panel in its place. Items are 40 px rows with an 18 px icon and bold muted text, 12 px corners, white at 6 % with white text on hover or focus. Focus lands on the first item; Escape, a click elsewhere, a resize or any scroll closes it.

### Track Row
50 px rows: a 44 px thumbnail (9 px corners), title in Manrope 800 with the artist below in muted 13px, an optional state badge, and the full duration in faint tabular figures. Hover tints the row white at 5 %. The playing track's title turns `glow-1`. A track that cannot play is disabled with its art and text at 40 %, and its badge says why before anyone presses play.
- **Found track row (search):** 56 px, 10 px side padding, 12 px between parts, 12 px corners. The whole row plays (pause when it is the playing track); on hover or focus the 44 px thumbnail takes a black veil at 45 % with a white play glyph, and at the right a heart and a «…» (32 px bare rounds, muted, white at 8 % on hover) appear before the duration (faint tabular figures, 44 px). The heart stays shown when liked (filled `glow-1`) and answers its press as the track tile's does, the «…» while its menu is open, and the row keeps its tint meanwhile. The title is 14.5px 800 on one line with its full name as a tooltip; under it the state badge, then the artist as a link that opens them. Pointing at a row relights the page (The Pointed Light Rule).
- **Best rows (two columns):** on «Всё» the ten best found tracks as two columns of these rows, 32 px apart, read down the first column and then the second.
- **Feed row (home):** the found track row with two more parts. The second line goes on after the artist with « · », a 14 px `Repeat2` and «репост от» in faint 13px bold and the reposter as a muted link that opens them (two names joined by «и»; three or more, the first and «и ещё N»); while it is there the artist keeps at most 55 % of the line and the repost part is what truncates. Before the heart, a «when» column (104 px, right-aligned, 12.5px faint figures: «только что», «12 мин назад», «3 ч назад», then «вчера», «3 дня назад», «12 окт», the year once it is not this one), from 576 px of list width. A playlist or album in the feed is the same 56 px row that opens it instead: no play veil, a 44 px mosaic (9 px corners), «Плейлист» or «Альбом» in faint 13px bold before its owner (a muted link) and the repost part, the «when» column, then its track count right-aligned in a 110 px cell where a track's heart, «…» and length would be.
- **Wide windowed list:** «Треки» in full. Over it a row of column heads in 12.5px faint («Трек», «Жанр», «Слушали», «Добавлен», «Длина») on a `line` rule; each row adds genre (150 px), plays (92 px) and the day it was added (104 px) as the list's width allows (from 576, 672 and 768 px of list width: plays, then date, then genre). Only rows near the screen exist (56 px rows, eight rows of overscan), so a list paged two thousand deep scrolls like its first page; loading rows are quiet `panel` shapes in the same rhythm.

### Download Round
One track's download as one round that always does the next sensible thing, in three looks: bare 32 px in a row (before the heart), deep smoke 36 px with the rim in a cover's hover cluster (before the heart and «…»), and the 54 px smoke round among a page's actions (the track page, after «Радио по треку»).
- **States:** `ArrowDownToLine` to download; a thin ring (white at 16 %, filling `glow-1` with a round cap, 300 ms ease-out per step, none under reduced motion) with the percent in 9.5px 800 figures while it comes in, turning into a pause glyph on hover; the same ring filled white at 45 % around a smaller arrow while paused; an empty ring around a faint arrow while it waits its turn; a `glow-1` `TriangleAlert` when it failed, its title the reason in plain words and whether a press tries again; and once saved a `CircleArrowDown` filled `glow-1` with an ink arrow, which turns into a bin on hover (a press deletes the copy, with «Вернуть»).
- **In sight:** like a liked heart, a row's round stays shown while the track is saved or on its way; on a cover, a 28 px black-60 % round in the top-left corner (Go+'s corner — Go+ is never saved) shows the saved disc, the ring or the alert without pointing.
- **Never saved:** Go+ and tracks that do not play here keep the round disabled at 40 %, its title saying why.
- **A list:** a playlist's or album's page has one round for the whole list beside «Перемешать»: the arrow while nothing is saved, the quiet white ring around it once some is, the `glow-1` ring with the overall percent while it comes in (a press pauses it), the `glow-1` disc when every track that can be saved is.
- **The «…» menu** says the same in words: «Скачать», «Пауза · скачано 42 %», «Продолжить загрузку», «Скачать снова», «Удалить скачанное», and «Отменить загрузку» while it is not finished.

### «Загрузки»
The library's last section, a chip with its count once anything is saved. «Перемешать загрузки» and «Найти в загрузках» on the actions row. First «Скачивается» with its count and quiet 32 px white-10 % pills «Пауза всем» / «Продолжить все»: 56 px rows (44 px cover, the title in 14.5px 800, then the artist and what is happening in 13px faint — «Скачивается · 42 %», «Ждёт очереди», «На паузе», or the reason in muted), each with the row's download round and a `CircleX` round that cancels; forty rows, then «и ещё N в очереди». Then «Скачано» with «N треков · 1,2 ГБ · только на этом компьютере» and a muted text button «Удалить все копии», over the wall of saved covers. On «Всё» a «Загрузки» shelf comes last, only once something is saved. Empty: «Здесь будет то, что ты скачаешь…» in the stage note.

**The Honest Copy Rule.** A deleted copy leaves every list at once, but its file goes only when «Вернуть» is no longer offered, and never while it is the track playing. A download never spins forever: it is coming in with its percent, waiting, paused, or failed with its reason; what a lost network stopped goes on by itself when the network is back.

### «Мои файлы»
A tab of its own, on the light like «Дневник»: the big word «Мои файлы», one lead line («Музыка с этого компьютера…»), then the sticky row (the white «Перемешать мои файлы», the filter well «Найти в моих файлах» — it reads title, artist and album — and the sort). Under it the smoke chips «Добавить файлы…» and «Добавить папку…» with the faint hint «или перетащи файлы в окно · mp3, m4a, flac, wav, ogg»; then the switch «Хранить копию в Cloudify» (on by default), its 14px 800 label beside it and, under both, one faint 12.5px line that says what the switch does now («…играет, даже если оригинал переедет или удалится» / «…только запомнит, где лежит файл»). The wall's title «Мои файлы» with its count carries the layout chips at its right — «Все», «Альбомы», «Артисты» (smoke, the chosen one white) — and under it a faint figures line «12 треков · 9 копий в Cloudify — 340 МБ». Grouped, each album or artist is a 16px 800 name with its faint count over its own wall, A→Я, the nameless last («Без альбома» / «Свой файл»); playing a cover plays its group. Dropping files shows the dashed `glow-1` well. The library's «Мои файлы» chip shows the same view under its chips.

### «Изменить трек» (Own File Editor)
An own file's «…» has «Изменить…» (`PencilLine`). It opens a sheet in the queue's material and place (right, 12 px over the bar, `min(460px, 100vw − 32px)` wide, up to `min(720px, 100vh − 180px)` tall, 22 px corners, `line`, the floating-menu shadow, the sheet rise; on a phone across the width over the dock), above the queue. Header: «Изменить трек» in Section type, under it one faint 12.5px line saying where the file is («Копия в Cloudify · из …» / «Лежит здесь: …» / «Файла больше нет на месте»), its format and size, and a × round. Then the cover: a 112 px square (14 px corners) beside «Обложка», the quiet pill «Выбрать картинку…» and two quiet text toggles «Из файла» and «Убрать»; a faint line says what «Сохранить» will do with it (until then the square shows an `ImagePlus`, `FileMusic` or `ImageOff` sign instead of the old picture). Fields are 44 px veil wells with faint 12.5px 800 labels: «Название», «Артист» (placeholder «Свой файл»), «Альбом», then «Жанр» and a 110 px «Год» side by side; a year that is not four digits rims its well and says «Год — это четыре цифры». A tint-5 % well at the bottom holds the switch «Записать и в сам файл» with «Только в копию в Cloudify — твой оригинал не меняется» for an mp3 copy, or one faint line saying why the file stays as it is (another format, or not a copy). Footer: quiet «Отмена», white «Сохранить» (dim until something changed). Esc, × and «Отмена» close it; a press outside does not, so typing is never lost. The player notice says what was saved («Сохранил «…» — и в файл тоже»).

The cover row also has a quiet text «Обрезать» (`Crop`). Choosing a picture, or «Обрезать», turns the sheet into its crop step in the same place (header «Обрезать обложку», Esc and «Назад» go back to the fields): a faint hint line, then the picture in a full-width square stage (14 px corners, an inset `tint`/20 rim, the thirds drawn faintly and brighter while dragging) — drag moves it, the wheel zooms towards the pointer, the arrow keys move it and + / − zoom; under it the step slider «Масштаб» (1×…5×) and quiet text buttons «Повернуть» (`RotateCw`), «Отразить» (`FlipHorizontal2`, pressed while mirrored) and «Как было». Footer: quiet «Назад», white «Готово». The cropped square then stands in the 112 px cover square until «Сохранить».

Under the tags well, after a `line` rule, the part «Звук» (15px 800; «Как в файле» as a quiet text at the right once anything is changed) with one faint line saying the file itself stays as it is. A 64 px tint-5 % strip shows the whole file's waveform: the part that plays in `fg`/80 (its bars following the fades and the gain), the rest in `tint`/16, two white handles (a 2 px line and a 12 × 28 px grip) dragged anywhere on the strip (the nearer one moves) or with the arrow keys (0.1 s, Shift 1 s), and a `glow-1` playhead while a preview plays. Below, «Начало» and «Конец» as 40 px veil wells of exact time (`1:05.3`) each with a round play button beside it that previews six seconds (it fills with `glow-1` and shows a stop square while playing; the player pauses), a faint «Играет 3:12», then step sliders «Плавное начало», «Плавный конец» (0…10 s) and «Громкость» (−12…+12 dB, «Тише» / «Громче») with a quiet «Выровнять» (`Wand2`) beside its name.

**The Original Stays Rule.** Nothing in «Мои файлы» ever writes to or deletes the person's own file: «Убрать» deletes only Cloudify's copy, and tags are written only into that copy.

### Offline Start
Without a network, the window opens as the person signed in last, straight on «Загрузки»: the saved tracks play, the light is grey and the status button says the network is missing. Only the very first start, with nobody to open as, is the «Нет связи» stage.

### Feed («Лента»)
The feed from the people you follow, under SoundCloud's rows on the home page: «Лента» in Section type (a heading, not a button: the whole feed is here), then its rows (see Track Row, feed row), newest first. It is windowed like every long list (56 px rows, eight rows of overscan), and the next page is asked for by SoundCloud's cursor while the end is within 1 200 px; three quiet row shapes stand under the list while it comes. Pressing a track plays the feed's tracks in its order from that one, skipping what cannot play here, as one queue named «из ленты» in the player («Из ленты», «Дальше из ленты» in the queue); pages that come in while it plays join the end of that queue. A playlist row opens the playlist. Pointing at a row lends the light nothing: the home page's light is the selection's.
- **Loading:** eight quiet row shapes. **Failed:** the held part over them; past the first page, the lone pill under the list. **Empty:** the home's empty-state panel, «Лента пока пустая. Подпишись на кого-нибудь на SoundCloud — и здесь появятся их новые треки и репосты.»

**The One Row Each Rule.** A track or a playlist that comes into the feed more than once — posted by its artist, then reposted by others you follow — is one row, where it came in last, naming who reposted it. An artist reposting their own track counts as their own post. Rows keep their places as more of the feed pages in: a later page only adds names to rows already there, and the feed's queue holds each track once.

### The Ribbon (signature)
Three stroked bands (130, 70 and 26 px wide in a 1440 × 440 drawing), blurred by 48 and 26 px, drawn in two gradients across `glow-2`, `glow-1` and `glow-3`, blended with `screen`, painted into a quarter-size canvas and stretched. Their swell follows the playing track's loudness curve; moods set energy (height), pace (speed) and a hue turn. It reads its colours from its own element, so a wrapper that sets `--glow-*` relights it without touching the rest of the window. It sits behind the hero (440 px tall, from 40 px below the top), behind the library (420 px, under a 480 px grain box) and behind the full-screen states, always with grain and faded edges.

### Player Notice
Under the playing title the player names the artist, and the name opens their page. The line under the playing title in the player bar can carry a short notice («Дальше: …», «Ссылка на трек скопирована») in white instead of the artist, for 7 seconds. It may carry one action that takes back what it reports («Вернуть»), set in Manrope 800 `glow-1`, underlined on hover; pressing it clears the notice. Taking a like off («Убрал из лайков: …»), taking a track out of the queue («Убрал «…»»), taking a play out of the diary («Убрал из дневника: …»), deleting a comment of your own («Комментарий удалён»), clearing what is next and the selection's two presses all report here with «Вернуть»; nothing asks for confirmation first. At 1100 px and narrower a notice keeps its words: it takes the second line, wrapping to two, in its short form where it has one («Больше такого», «Не то — убрал»), its full text as the title, and «Вернуть» moves to the line below.

**The Honest Unlike Rule.** A like taken off leaves every list at once, but SoundCloud is asked only when «Вернуть» is no longer offered (7 s, the notice's life), or at once without a network. «Вернуть» shows the cover again in its own place, since it never left the list on SoundCloud; a refusal brings it back the same way, and «Что не так» says why. A heart is never shown as done when it is not.

### Waveform Seek
The player's progress bar is the playing track's real waveform: 4 px bars with 2 px gaps, 8–34 px tall, the played part filled with a `glow-1` → `glow-2` vertical gradient and the rest white at 18 %. It is a keyboard slider (arrows ±5 s, Page keys ±30 s). Without a waveform it draws a quiet even line.

### Resume Mark
After a restart the player waits, paused, where it stopped, and for six seconds a small floating mark stands over the waveform at exactly that moment: «Продолжил с 3:41» in Manrope 800 at 12.5px, white on `panel-hover` with a 1 px inner `line` rim and 12 px corners, its bottom 30 px above the waveform (just over the player bar's top edge), with a 2 px thread down to the waveform running from white at 35 % into `glow-1`. Meanwhile the elapsed time to the left of the waveform is `glow-1`. It fades in over 300 ms, rising 2 px, and fades out the same way after six seconds, or at once when play starts, the track is sought or another track is chosen; under reduced motion it simply appears and goes. A track waiting at its very start gets no mark. It never takes clicks. Chosen 2026-11-05 from a live prototype («У волны») over a white notice in place of the artist and a faint third line.

### Player Bar
The 84 px `dock` floor. Now playing at the left: a 56 px cover (12 px corners), the title in Manrope 800 at 15px (a link to the track's own page, underlined on hover), and under it the artist (a link) then « · » and where the queue came from, both muted 13px; the artist keeps its room and the source label is the one that truncates. The transport: shuffle, back, the 44 px white play round, next, repeat, 6 px apart, with shuffle and repeat as mode rounds (repeat cycles off → queue → track; repeat-one shows the repeat icon with a 1). Shuffle is disabled for the endless selection, which is already mixed, and its title says so. Then times in faint tabular figures around the waveform. At the right: heart, lyrics, the sliders round that opens «Настроить подборку» (lit while it is open), the queue round (lit while the queue is open), mute and volume, 10 px apart. Every control's title names its key («Перемешать (S)», «Очередь (Q)»).
- **While the selection plays:** the now-playing column holds three lines: the title, the artist, then the «почему» line in 12.5px faint, one line with its full text as the title, two lines at 1100 px and narrower (see The Worked-Out Reason Rule). It replaces the « · source» label, since where the track came from is in it, and gives way while a notice shows. The heart likes and unlikes the playing track (`glow-1` filled while liked; an unlike offers «Вернуть» in the notice). Before the heart stand «не то» (thumbs down) and «больше такого» (thumbs up), both icon buttons, then a 1 px white-12 % separator 20 px tall.

### Mini Player
A second window of its own, frameless, always on top and on every desktop, for listening while working in other apps (computer only). The window is see-through; its body is a 340 × 96 `dock` tile (width 300–480, the height fixed) with 22 px corners and a `line` border, lit faintly from inside by the cover: `glow-1` at 32 % in a soft ellipse behind the cover and `glow-2` at 18 % from the top right corner, the same three colours as the big window's light, cross-fading with it. At the left a 68 px cover (14 px corners, artwork inside a card) that is also the way back to the big window. Beside it the title in Manrope 800 at 14px and the artist muted at 12.5px, both one line, coming in softly with a new track; at the right of the title two quiet 24 px rounds, «вернуться в большое окно» and ×, faint until pointed at. Under them the transport: back, the 34 px white play round, next, then the heart at the far right (`glow-1` filled while liked). Along the very bottom a 3 px line of how far it has played, `glow-1` → `glow-2` over white at 8 %. The whole body drags the window; its buttons are the only holes. Nothing playing: «Ничего не играет» and a muted line to play something in the big window, the controls at 40 %. Space plays and pauses in it too. It opens from the player bar's «⋯», the command line and ⌃⌥M, where it stood last time; the big window minimizes meanwhile, and «вернуться» brings it back and closes the mini one.

**The One Player Rule.** The music plays in one place only: the big window. The mini player is a mirror with buttons; it never loads a sound or asks SoundCloud anything, and it shows exactly what the bar shows (the real names, the same heart, the same light).

### Queue Sheet
«Дальше»: the queue in the floating-menu material (`panel`, `line` border, the floating-menu shadow) with 22 px corners, rising out of the queue round over the page (200 ms, from 10 px lower at 97 % scale, anchored toward the round; no motion under reduced motion). It takes the focus when it opens and gives it back to the queue round; Esc, Q, its × or a press outside it (the player bar and menus over it do not count) close it.
- **Header:** a 72 px cover (12 px corners) that plays or pauses, with a 26 px black-70 % badge in its corner showing a `glow-1` sound or pause icon; beside it the title in Manrope 800 at 15.5px in `glow-1`, the artist (a muted link) and a faint 12.5px source line: where the queue came from, how many tracks, «вперемешку» or «по порядку», and a `glow-1` 800 text link «перемешать» / «вернуть порядок». The endless selection says instead that it picks itself as you listen. A 32 px × round at the top right.
- **Tabs:** two filter pills (30 px, white 6 % muted, the chosen one white with ink, the count after the name in 12px figures at 60 %): «Дальше N» and the played-before tab, shown only when something is above the playing track. See The Honest Queue Rule for its name.
- **List:** windowed like every long list (fixed heights: 56 px rows, 34 px group names, eight rows of overscan), its top and bottom fading out over 8 and 24 px. «Дальше» is in groups named in faint 12.5px bold: «Ты добавил» (what was added with «Играть следующим»), then «Дальше из …» (the source's own name: «Дальше из лайков», «Дальше из «…»», «Дальше в подборке»). The played-before tab lists newest first, its art and text at 45 % until pointed at. A row added by hand that sits outside «Ты добавил» carries a «ты добавил» badge in `glow-1` text on `glow-1` at 15 %.
- **Row:** a 16 px grip column, the 44 px thumbnail (9 px corners), title in 14.5px 800 with the state badge and the artist link under it, the duration in faint figures and a 32 px × round. The whole row plays it; hover or focus tints it white at 5 %, shows the grip, the play veil on the thumbnail and the ×. The keyboard: arrows move between rows, Enter plays, Delete or Backspace takes out, Alt+↑/↓ moves the row.
- **Dragging:** the grip lifts a ghost of the row (`panel-hover`, 12 px corners, the dragged-row shadow) that follows the pointer while its place stays empty; the rows between slide over by one row in 160 ms on `cubic-bezier(0.2, 0.8, 0.2, 1)` to open the gap; near the list's edge (48 px) the list scrolls; Esc puts it back.
- **End note:** after the last row, in faint 12.5px, how the queue really ends: it stops, it starts again from the first track, the one track repeats, or the selection adds more.
- **Footer:** «Впереди N треков · время» in faint tabular figures, and at the right the quiet 32 px white-10 % pill «Очистить дальше» with its icon (white at 16 % on hover, 40 % when there is nothing ahead).
- **Empty:** «Очередь пуста» in 15px 800 with one muted line saying what to put on.

**The Honest Queue Rule.** The queue never claims more than happened. The played-before tab is «Уже играло» only when every track above the playing one really played; when some were only passed over (a jump forward, a list started from its middle) it is «Выше в списке». The end of the list says how the queue will really end, with the key that changes it.

### Key Help
A sheet that rises 24 px out of the player bar over 240 ms (no motion under reduced motion): full width, `panel` with a `line` border on all but its bottom edge, 22 px top corners and the upward sheet shadow, 22 px / 32 px padding. The player bar under it stays usable. It takes the focus itself, not its button, so space still plays, and gives it back on close (Esc, ?, its × or a press outside).
- **Keyboard:** a drawn keyboard of 34 px keys 4 px apart (wide keys in whole key widths), the arrows as a 34 × 25 px upside-down T at the end of the bottom row, the Mac or PC bottom row by platform, labels in Manrope 700 at 11.5px. A key that does something is white at 10 % with a `glow-1` underline (on a Mac, fn too, for Home and End); a key that does nothing is dimmed almost away; the pointed key, or every key of a pointed line, fills `glow-1` with ink text; a pressed key dips 1 px and shrinks to 96 %. Pointing at or pressing a key says what it does, and a press really does it.
- **Text column:** «Клавиши» in Section type with a 32 px × round; a white-5 % banner (14 px corners, at least 62 px tall, announced politely) with the keycaps and the action in 15.5px 800, or, at rest, an invitation to point or press; then every line of the map as a 30 px row, muted 13px with its keycaps at the right, white at 6 % with white text while it is the line spoken of; then a faint note that keys are quiet while typing and that the layout does not matter; last, on a computer, the group «Везде» (13px 800 heading) with the keys that work from anywhere, drawn as the same rows, and a faint note that a combination another app holds stays with it (on Linux also that Wayland keeps such keys from apps).

**The Quiet Keys Rule.** The window's single keys (space, arrows, digits, letters) stay silent while typing in a field, leave a focused control the keys it handles itself (a slider's arrows, a keyboard-focused button's space, a queue row's arrows), and never take Cmd or Ctrl shortcuts; the only ones the app uses are ⌘K / Ctrl+K, which opens and closes the command line from anywhere, even while typing in a field, and ⌘F / Ctrl+F, handled by the filter. While the command line is open every single key is its own and the window's stay quiet. Home and End («fn ← →» on a Mac) go to the ends of a long list, as the jump round does, and only where it exists; elsewhere they are left alone. Held down, only seek and volume repeat. Apart from all of this stand the keys that work from anywhere, even with the app in the background: ⌃⌥ + space, ←, → and M (Ctrl+Alt elsewhere) play or pause, go back or on, and open or close the mini player; the system hands them to the app, so they never reach a field and never clash with the window's own. Esc closes the key help first, then the desk, then the queue, and leaves an open menu its own Escape.

**The Physical Keys Rule.** Hotkeys are read by the key's place on the keyboard, not the letter it types, so Q, S, R and M work the same in the Russian layout; the help draws them in Latin.

### Keycap
A key name as a cap, used in the key help, in the account menu («Настройки ⌘ ,»), on the settings page and in the command line (each command's keys, the foot's hints, Esc in the field; all small): veil, 7 px corners, a 1 px white-6 % bottom edge, Manrope 800 white, 26 px tall (12px text) or 22 px small (11px); arrows are drawn as icons, a range as «0 … 9», the modifier by platform (⌘ / ⌥ on a Mac, Ctrl / Alt elsewhere).

### «Настроить подборку» (Selection Desk)
The selection set in one place, rising out of the player bar like the key help and in its material: full width, `panel` with a `line` border on all but its bottom edge, 22 px top corners, the upward sheet shadow, the same 240 ms rise (none under reduced motion). The player bar under it stays usable. It takes the focus itself and gives it back on close; Esc, the × or a press outside close it (the player bar and the sliders rounds do not count). Its layout is under Layout.
- **Header:** «Настроить подборку» in Section type, the learning badge (see Learning Badge), a 32 px × round at the far end (muted; white at 8 % with a white icon on hover).
- **Columns:** each named in 13px faint 800 («Знакомое и новое», «Из чего», «Что подборка знает о тебе»), 12 px above its content.
- **Balance column:** the balance slider (see Balance Slider); under it its sentence in 14px bold white («Каждый третий трек — новый»); when the balance asks for new tracks and the radios offer none, a muted 12.5px note that says so and that familiar music plays meanwhile. Then, 18 px down, the strip of the next twelve covers, 6 × 2 (12 × 1 in two-column mode), 10 px apart: each a 12 px-cornered cover with a 24 px black-78 % round tag at its top left (a familiar track: the white icon of its source; a new one: a `glow-1` Sparkles, and the cover takes the new-track ring), its title in 12.5px 800 and the first part of its reason in 11.5px faint, the whole reason in its title. As the balance moves, covers slide to their new places in 160 ms on `cubic-bezier(0.2, 0.8, 0.2, 1)` and new ones fade in from 94 % scale; still under reduced motion. While the selection plays the strip is what the queue holds next, else what would play. A 12px faint legend draws the two tags (20 px rounds) with what each side is made of. Last, this session's presses as 30 px veil chips («Больше такого, как «…»» / «Меньше такого, как «…»» after a 14 px `glow-1` thumb), each with a 22 px × that takes it back.
- **Source rows:** likes, history, last winter, this week a year ago, stations, related: a 12 px-cornered row (white at 4 % on hover) of a 34 px icon well (10 px corners; `glow-1` at 15 % with a `glow-1` icon when on, veil with a muted icon when off), the name in 14px 800, then one 12.5px line saying what it holds now (faint) or, when empty, why and when it fills (muted, see The Honest Source Rule); when on and not empty, a 28 px white-6 % pressed-button group «реже / как обычно / чаще» (the pressed one white at 14 % with white text); at the right a 38 × 22 px switch (white at 16 %, `glow-1` when on, a 16 px white knob).
- **Что подборка знает о тебе:** in muted 13.5px with the figures in white 800: «Выучено по N прослушиваниям дневника» (or «Учусь: N из 30 …», or the rules it plays by when nothing is learned or the diary cannot be read); then «Дослушиваешь» and «Бросаешь в первые секунды» (12.5px faint 800 names) over artist rows: the name in 13.5px 800, «дослушиваешь 14 из 19» in faint tabular figures, and a 4 px bar on white at 10 % filled with the `glow-1` → `glow-2` gradient for what was heard out, white at 40 % for what was left early; rows split by a white-5 % hairline; last, how many tracks were sent away with «не то».

### Balance Slider
«Знакомое ↔ Новое» in thirteen stops. A 40 px hit area; inside it a 6 px rail (white at 16 %, inset 12 px) with thirteen 4 px dots at white 30 %, filled from the left with `glow-1` → `glow-2`, and a 24 px white knob with the slider-knob shadow that grows to 1.1 while held. The end labels («Знакомое», «Новое», 13.5px bold) are muted, and the one on the side the knob is in brightens to white. Drag, click a place, arrows ±1, Page keys ±3, Home / End; the arrows stay the slider's while it has the focus (The Quiet Keys Rule). Its value is read out as its sentence.

### Learning Badge
How much the selection has learned, said honestly: a 28 px pill of ten 4 × 10 px marks (white at 22 %, filling `glow-1` one per three plays over the first 30) and the words: «Правила по умолчанию» before the first play, «Учусь: N из 30» while learning, «Дневник не читается — по правилам» when the diary cannot be read. Its title says what the marks mean. On a panel (the desk's header) it is white at 6 % with muted 12.5px bold text; on the light (after the mood chips) it is smoke with the rim and a 6 px backdrop blur, text white at 85 %. Gone once it has learned.

**The Worked-Out Reason Rule.** The «почему» line, the strip's reasons and the desk's counts quote only facts the engine worked out from the diary as it is now, and they are worked out again whenever the diary changes: an erased diary reads «пока по правилам — тебя ещё не выучил», never what it said before. The most telling part comes first («Дослушал 7 из 11 · из твоих лайков»), at most two parts, and its figures are held whole by no-break spaces so a narrow line never splits «7 из 11».

**The One Song Rule.** One song is one identity across its uploads: a version or re-upload plays once in the selection, and a re-upload of a song you liked or just played is never offered as new.

**The Honest Source Rule.** A source with nothing to give says why and when it will fill («Пусто: появится в октябре 2027, когда дневнику будет год»), in muted text where a full source's line is faint; its weight group stays hidden until there is something to weigh.

**The Rules By Default Rule.** Before the diary holds a play the selection says it plays by default rules («Правила по умолчанию»; «Пока по правилам: два лайка, потом трек со станции» as «Как обычно»'s lead), while learning it says how far («Учусь: N из 30»), once learned how much it learned from («Подбираю по твоему дневнику — N прослушиваний»). It never claims to know you before it does.

### «Текст» (Lyrics Sheet)
The playing song's words in the queue's sheet material and place (430 px at the right, 12 px over the bar, 22 px corners, the floating-menu shadow, the same rise), opened by the player bar's `MicVocal` round (lit while open) or L; it takes turns with the queue and the desks. Header: «Текст» in Section type, under it in 12.5px faint «Артист — Название» by the real name and how it is shown («в такт песне», «без подсветки: …»), a × round. Synced lines are 17px 800 buttons in muted (past ones faint), the sung one 21px white; the list keeps the sung line in the middle, scrolling smoothly (at once under reduced motion), and leaves the reader alone for 2.5 s after a wheel; a press plays from that line. The list fades out over its top 12 % and bottom 18 % and shows no scrollbar. Quiet states use a centred `MicVocal` over 15px 800 and one 13.5px muted line: nothing plays, LRCLIB has no words (it says what it looked for), an instrumental, no network. A faint 12px foot: «Текст — LRCLIB, открытая база текстов».

### «Сейчас играет» (Full-Screen Player)
The playing track over the whole window (z 60, above everything but the command line), growing out of the player in 260 ms (from 98.5 % and 12 px down; none under reduced motion). The player bar's cover is its door (a `Maximize2` veil on hover), and F.
- **Light:** either the ribbon behind the whole window («Свечение», dancing with the sound when that is on) or the cover itself at 125 % with an 80 px blur and saturate 1.5 («Обложка»), at the strength set (20–100 %); a new cover fades in over the old in 1.6 s. A radial vignette into ground at 75 % and the grain over it all.
- **Top:** a drag region with the 44 px smoke «Свернуть» round (`ChevronDown`), «Сейчас играет» in 13px white at 60 %, and the «…» round at the right.
- **Body:** the cover at `min(52vh, 40vw, 520px)` with 26 px corners and the hero shadow, the title under it in Manrope 800 at `clamp(24px, 3vw, 36px)` (two lines), the artist and the queue's source in 17px white at 70 % / 45 %. Beside it, the lyrics at the big size (the sung line 34px white, the rest 26px at 60 % / 35 %) or the visualizer: 56 rounded bars from 35 Hz to 16 kHz on a log scale, filled `glow-2` → `glow-1`, rising fast and falling slow, at about 30 fps while it plays. Under 1000 px wide the side column steps out.
- **Bottom:** the waveform seek across the width with its times, then the transport centred (shuffle, back, a 64 px white play round, next, repeat) and the heart and the download round at the right.
- **«…» menu:** the floating track menu's material, 280 px: «Текст песни» / «Визуализатор вместо текста», «Свет» as a two-option segmented pill («Свечение», «Обложка»), «Сила» as a range, then «Очередь», «Звук», «Открыть трек», «Перейти к артисту» (these close the full screen first).

### Real Names
A re-upload is shown by its real name wherever a track is named; the uploaded name is always one step away: the title's tooltip («… · загружено как «…»»), the track page's lead line («Загружено как «…» · uploader · показать как загружено»), the «…» menu's «Как загружено» / «Настоящее имя», and «Настоящие имена» in «Настройки» → «Внешний вид». The real artist is not an account, so pressing it searches for them; the uploader stays the link that opens a page.

### «Звук» (Sound Desk)
The sound set in one place, rising out of the player bar in «Настроить подборку»'s material and behaviour (full width, `panel`, `line` on all but its bottom edge, 22 px top corners, the upward sheet shadow, the 240 ms rise, focus taken and given back, Esc / × / a press outside close it). It takes turns with the queue and the selection desk. The player bar's `SlidersVertical` round opens it (lit while open), and E.
- **Header:** «Звук» in Section type; when the sound plays around the graph, a white-6 % pill «Звук идёт напрямую — эквалайзер и переходы отдыхают» and one faint line saying why.
- **Columns** (1.5 : 1 : 1, 32 px gaps; two from 1179 px): «Эквалайзер», «Громкость», «Переходы и свет», each named in 13px faint 800.
- **Equaliser:** its switch beside the name; the presets as 30 px pills (white 6 % muted; the chosen one white with ink), «Своё» once a band was moved by hand; then the preamp and the ten bands as **band sliders**: a 124 px vertical rail (white at 12 %, 4 px), a white hairline at 0 dB, the part between 0 and the knob filled with a `glow-2` → `glow-1` gradient, a 16 px white knob with the slider-knob shadow, the value above in 11.5px muted figures («+3», «−1,5») and the band under it in 11.5px faint («31», «1к», «16к»); the preamp stands apart behind a white-8 % rule. Behind them the curve the bands make, a 2.5 px `glow-1` → `glow-2` line over a white-8 % zero line, worked out from the same filters; the whole block at 55 % while the equaliser is off. Arrows ±0.5 dB, Page keys ±3, Home / End the ends, 0 or a double press back to zero.
- **Settings with a switch** (levelling, night mode, the dancing light): the name in 14px 800, one 12.5px faint line saying what it does now — levelling names what it did to this very track («Этот трек громче обычного — тише на 4,7 дБ», «Меряю…»).
- **Step sliders** (balance, crossfade): the balance slider's anatomy (6 px rail, 24 px knob) with its ends named in 13px muted («Л» / «П», «Выкл» / «12 с»); the balance fills from the middle and has a centre tick, a double press centres it. Under each, its sentence in 12.5px faint.

**The Quiet Switch Rule.** Nothing in the sound is switched in or out: a flat band, a dry path and a centred balance change nothing, and every change glides over a few hundredths of a second, so moving a slider never clicks. Where the window gives Web Audio nothing but silence, the sound goes around it for good and the desk says so, rather than playing silence.

### «Сейчас» (the Moment, in the Selection Desk)
A row at the foot of «Настроить подборку», over a white-6 % rule 32 px under its columns, in the same three columns. «Настроение сейчас»: two step sliders («Спокойнее ↔ Жёстче», «Светлее ↔ Темнее», −1…+1 in tenths) and one faint line saying where they stand and when they will be back to usual. «Чем занят»: the five activities as the presets' 30 px pills (the chosen one white with ink; pressed again, it lets go), a faint line saying what it does (and «Строго» for running and sleep), then where the day is («Сейчас вечер: подборка тянется к тому, что ты дослушиваешь по вечерам (в дневнике таких прослушиваний 48)»). «Погода и проверка»: two settings with a switch, each with its faint line — the weather says the city, the sky and the temperature and where it came from; the check says what it found, honestly.

On the home page «Бодрее» and «Спокойнее» gave way to one chip of the same material, «Настроение…», which opens the desk and, once something is set, names it («Бег · жёстче»), white like a chosen mood.

**The Not Guessed Rule.** What you are doing is only ever what you said. The app never infers an activity, and an activity that holds strictly to the sound never lets unmeasured music in: it says there is too little measured instead.

### «Подборка по словам» (Words Field)
Under the mood chips on the hero, 16 px down, at most 460 px wide (the width on a phone): the filter well's material on the light — 40 px, 20 px corners, smoke with the inner rim and a 6 px backdrop blur, the smoke deepening while it has the focus — a 16 px `Sparkles` at white 70 %, the field in 14px bold with a `glow-1` caret and the placeholder «Опиши словами: «что-то грустное под дождь»» at white 55 %, and, once there is text, a 32 px white round with an ink `ArrowRight` at its end. Enter does the same. Under it, after it is used, one 13px bold line at white 70 %: how the words were read in the desk's own words («Понял так: намного темнее · спокойнее · чтение · нейросеть» / «· по правилам»), «Думаю…» while a model reads, or what to try when nothing was understood. The command line has the same as its first row, «Подборка: «…»» with a `Sparkles` icon and the reading as its line.

**The Controls, Not Picks Rule.** The words only ever move the selection's own controls (the moment's two sliders, what you are doing, the familiar ↔ new balance), which the desk then shows as if set by hand; the selection picks the tracks. Simple words work by rules alone; a model only reads more of them.

### «Распознать по звуку» (in the Lyrics Sheet)
When LRCLIB has no words, the sheet's quiet state («Текста нет» and what it searched for) gains one 12.5px faint line and one action under it. With a model that hears: «Уйдёт только звук этого трека — в <host>.» and a 36 px white pill «Распознать по звуку» with an `AudioLines` icon; while it listens, «Слушаю трек… Это может занять минуту.» and the pill dims. Without a provider, or not allowed: the line says how to turn it on and a 32 px white-8 % pill «Нейросеть» opens the settings there. A provider that cannot hear (Anthropic, Ollama) says so, with no action. Heard words show as plain lines (16px bold), under a 12px faint `AudioLines` note «Распознано машиной по звуку — в словах могут быть ошибки», with a quiet «Распознать заново» at the end.

### «Нейросеть» (AI Settings)
A section of the settings page, built of its groups and rows. **Нейросеть:** «Кто отвечает» as a choice well («Выключена», «Ollama», «OpenAI-совместимая», «Anthropic») over the lead and a muted line about the chosen one; the address and the model as 36 px veil fields (12 px corners, 13.5px bold) that save when left or on Enter, the model offering what «Проверить» found; the key as a password field with «Сохранить ключ» / «Удалить ключ» action pills, its hint saying only whether a key is in the keychain — never the key; «Проверить» says in one faint line what it found. **Что уходит с устройства:** first where to («Куда: api.anthropic.com», or «Ничего не уходит: нейросеть работает на этом компьютере») with what never leaves; then one row per task — its name, what exactly it sends and when — with a switch, all off until switched on; a task the provider cannot do is disabled and says why. **Расходы:** the monthly cap (a 96 px field, US dollars) with «Потрачено ≈ $0.01 из $1.00» and the requests and tokens in faint lines; an OpenAI-compatible service's three prices; «Ollama бесплатна — лимит не нужен»; how many answers are kept, with «Забыть ответы».

**The Optional Brain Rule.** Nothing is cut down without a model: every entry point either works by rules (the words field), stays silent (names, descriptions) or says plainly how to turn it on (lyrics by ear). A model's name or description shows exactly like a rule-made one, and «Как загружено» takes it back the same way.

### «Чистка лайков»
A library view with the opened-item header («Чистка лайков» and its lead), then one centred column as wide as the card (`clamp(260px, 100dvh − 500px, 400px)`, the whole width up to 440 px on a phone). Over the card, a quiet «Вернуть» on the left (once something is decided) and a faint «3 из 12» on the right. **The card:** a panel with 30 px corners, 12 px inset and the lifted card's shadow; the real cover square at 22 px corners, the real title (Manrope 800, 19 px, two lines at most), the artist in muted 14.5 px and why it is offered in faint 13.5 px. On the cover's foot, a 48 px white round for its piece (play, pause, a spinner while it loads, «ещё раз» at its end, a muted speaker when it will not play, with the reason beside it) and a 3 px line of how far the piece has played in `glow-1` → `glow-2`. The next card stands behind at 94 % and 60 %, 14 px lower. The page's light takes the card's cover. **Deciding:** under the card, a smoke pill «Убрать» (heart-off), a bare 54 px round «Решу потом» (chevron down) and the white pill «Оставить» (heart), each with its keycap (← ↓ →) under it, hidden on touch screens and phones; then one faint line on what «Убрать» really does. A drag sideways moves the card with the pointer or finger, tilting up to 14°, and stamps it: a white «Оставить» pill tilted −6° at its top left going right, a dark «Убрать» at its top right going left. Let go past 120 px (or flicked) it flies off that side with an ease-in over 300 ms; otherwise it springs back. «Решу потом» sinks it 60 px and fades. The next card rises from behind in 220 ms. Under reduced motion it never tilts or flies: it fades in 120 ms. **The end:** in the card's place a panel with a `glow-1` round check, «Готово» (Manrope 800, 28 px), the tally in muted 17 px («Убрал 5, оставил 7, отложил 2»), what stayed in the likes and why, a note that kept ones rest three months, and the white pill «Вернуться в лайки». On «Лайки», a quiet white-6 % pill above the wall leads there only while something is found.

### Status Button
The one place for what went wrong: a 38 px pill in the top bar between the command well and the account, there only while something is wrong. White at 8 % (13 % on hover, 16 % while open), Manrope 800 at 13.5px, a 17 px icon or an 8 px dot before the words. It arrives over 250 ms from 92 % scale.
- **One problem:** its few words («Лайки не загрузились») after a `TriangleAlert` in `glow-1`. **Several:** «N проблем».
- **Offline:** «Нет сети» after a pulsing `fg-faint` dot. **Back:** «Сеть вернулась» after a `glow-1` dot, for 3.5 s, then the button goes.
- **Narrow windows:** its words give way before anything else in the bar: they shorten with an ellipsis as the window narrows, and at 1100 px and less only the sign stays, a 38 px round like the inbox rounds beside it; the words stay in its title and in the panel.
- **Expired sign-in:** the button turns white with ink text, «Войти снова» with its icon, and opens the «Вход устарел» sheet instead of the panel.
- **Ping:** when an action fails the button plays the status ping (see Elevation & Depth).
- **«Что не так»:** a floating panel fixed under the bar at the right (62 px from the top, 22 px from the edge; the inbox panels drop in the same spot, see The One Spot Rule), 440 px wide, `panel`, `line` border, 22 px corners, the floating-menu shadow, 8 px padding, dropping in from 8 px higher over 200 ms; it scrolls inside itself and closes on Esc or a press outside. Its title in Section type with a 32 px × round. Each active problem is a card (16 px corners, 14 px / 16 px padding): the title in 15px 800, the plain-words text in muted 13.5px, then a row of 32 px white-10 % action pills («Повторить», «Перезапустить», «Войти снова», «Понятно»), a white-6 % countdown pill «Повторю сам через N с», the «Подробнее» disclosure (muted 800, its chevron turning over) and the time in faint tabular figures at the right. A card a part of the page asked for is tinted white at 4 % and opened. Problems that read the same are one card, and its «Повторить» asks for all of them.
- **Подробнее:** a white-4 % well (12 px corners) of name–value rows in 13px bold (faint names in a 124 px column): what SoundCloud answered, what was asked, when; the raw message in a mono well (white at 5 %, 10 px corners, 12px monospace, muted, at most 112 px tall); and «Скопировать для отчёта» (white-8 % pill, «Скопировано» with a check for 2 s).
- **Уже прошло:** solved problems below, named in faint 12.5px bold; their cards are shorter, the title muted 14px, no text, and the time says when it passed.
- **Nothing wrong:** opened from «Сеть вернулась», the panel says in muted text that everything works and where a problem would show.

**The One Place Rule.** Whatever goes wrong is told in one place: the status button and its «Что не так». A part of the page never carries its own error panel, banner or retry button; it keeps its shape and points to the one place. Reasons, actions and SoundCloud's answer live there, one click away.

**The Useful Retry Rule.** «Повторить» appears only when asking again can help: not while offline (the app asks by itself when the network returns), not while SoundCloud has said how long to wait (the countdown says when it will ask by itself), never for a part that broke (that is «Перезапустить»). The words agree with the part that failed («История не загрузилась», «Плейлисты не загрузились»).

### «Вход устарел» Sheet
An expired sign-in asks again from the same spot as «Что не так», in the same material (460 px, 22 px padding, 20 px at the bottom), as an alert dialog; the page stays visible behind it and nothing is cleared. The title in Unbounded 800 at 30px; the text in muted 14px; then a 46 px white pill «Войти снова» (scales 1.03 / 0.97; a spinner and «Жду вход в окне SoundCloud…» while it waits), and muted «Позже» and «Подробнее»; a short status line under them when the window closes early or fails. Last, two faint 13px links side by side, «Через браузер» with a globe icon and «Вставить ключ вручную» with a key icon; each opens its panel (the browser list or the token field) in a white-4 % well, one at a time.

### Sign-in Through the Browser
A panel under the sign-in stage's three buttons (or in the «Вход устарел» sheet), in the token field's material: `panel` at 95 %, 22 px corners and 16 px padding on the stage, a white-4 % well with 16 px corners in the sheet. Only one of the two other ways is open at a time, and the stage's button for the open one stays lit. Its name in bold 13.5px, one muted 12.5px line on how it goes, then a 52 px row per browser on this computer, the ones that can sign in first: a 32 px veil round with the state's icon (a globe; a padlock while macOS guards the browser's files; a no-entry sign for one that encrypts), the name in Title type (800, 14.5px; muted when it cannot be used), and what it can do in 12.5px under it («Можно войти» muted, the rest faint). At the right a 36 px pill: white «Войти» for a browser that can, white-10 % «Открыть настройки» for one macOS guards (it opens Full Disk Access in System Settings), nothing for the rest. While one waits its round spins, its line says «Жду вход в …», its pill becomes white-10 % «Отмена» and the other «Войти» pills step back to 45 %. Rows tint white at 4 % on hover. Under the list, faint 12.5px says where Full Disk Access is, only while a browser needs it; a bold 13px muted status line follows when the wait ran out or failed. The list is asked for only once the panel opens (on recent macOS even looking into another app's folder can make the system ask), and again whenever the window gets the focus back.

**The Said Before Tried Rule.** A way in that cannot work on this computer says so before it is tried, in plain words and with its reason: a browser that encrypts its cookies, one macOS guards, one never opened, the window's captcha on Linux. What is known to fail is never offered as a button.

### Inbox Round
A 38 px circle in the top bar, before the account and 8 px apart from it: the bell (`Bell`) for «Уведомления». The status button's material: white at 8 % (13 % on hover, 16 % while its panel is open), an 18 px white icon. It is named in its title and label («Уведомления»; «…: есть новое» while dotted), says whether its panel is open, and opens or closes it. (A speech bubble for «Сообщения» stood beside it until 2026-12-07; messages are gone: SoundCloud lets other apps only read them.)
- **Dot:** an 8 px `glow-1` dot 7 px in from the round's top and right edges, clear of the icon, arriving like the status button (250 ms from 92 % scale; none under reduced motion). It means there is a notification newer than any the panel has shown (see The Seen Here Rule). It is the only colour the round takes. No count, no pulse: it waits.

### Inbox Panel
«Уведомления» drops where «Что не так» drops and in its material: fixed 62 px from the top and 22 px from the right, `min(460px, 100vw − 44px)` wide and never taller than the window minus 190 px, `panel`, `line` border, 22 px corners, the floating-menu shadow, dropping in from 8 px higher over 200 ms (none under reduced motion). The head is the name in Section type (20 px in, 18 px from the top) and a 32 px × round; the list scrolls inside under it with 8 px at the sides and more pages arrive 400 px before its end. It leaves the focus where it was; Esc, its × or a press anywhere outside the round and its panel closes it, and Esc or × give the keyboard back to the round. Opening a person or a playlist from a panel closes it, so the page shows. Loading rows are quiet shapes in the rows' rhythm (a 40 px round, two bars, a 44 px square, `panel-hover`, pulsing); a list that failed keeps those shapes under the held pill and says why in «Что не так» («Уведомления не загрузились»); the rest of a long list that failed is the lone pill under it (see Held Part).
- **Row:** 10 px padding, 12 px corners, white at 4 % on hover or focus; a 40 px face at the left that opens the person, its name a 800 white link (underlined on hover) that does the same (The Every Name Opens Rule); the rest of the row is one press.
- **Empty:** a note in 15px 800 over a muted 13.5px line saying what will show up («Пока тихо»).

### «Уведомления» (Notifications Panel)
What happened, newest first, in groups by day on this computer's clock: «Сегодня», «Вчера», then the date («4 ноября», with the year once it is not this one), named in 12.5px faint bold with 12 px above and 4 px below; anything undated last under «Без даты».
- **Row:** a grid of the 40 px face, the sentence and a 44 px cover (9 px corners), 12 px apart and top-aligned. The sentence is 14px at 1.4, at most three lines: the name, what happened in muted 600 («лайкнул твой трек», «репостнул», «подписался на тебя», «прокомментировал», «выложил новый трек / плейлист / альбом»), the title in «» in white 700 (`glow-1` while it plays). When SoundCloud did not say what, it says so: «лайкнул — SoundCloud не сказал что». A comment follows after a colon in its own quote: white at 5 %, 12 px corners, 8 / 12 px padding, 13.5px 600 white, at most three lines. Under it in 12.5px faint bold figures: a 6 px `glow-1` dot for what came after the last look, then how long ago («только что», «5 мин назад», «3 ч назад»; older than a day, the clock «21:40», since the day is in the group's name), then the state badge of a track that cannot play.
- **Press:** a track plays, and the notifications' tracks, each once and in the panel's order, become the queue («из уведомлений»); the playing one pauses. A playlist or album opens. A follow opens the person. A track that cannot play is not pressable: its cover drops to 40 % and its badge says why.
- **Cover:** a track's takes the play veil (black at 45 %, a white play glyph) on hover or focus; the one in the player keeps black at 55 % in `glow-1`, a sound icon while it plays (pause on hover) and a play glyph while paused. A follow has no cover; its column stays, so the sentences line up.

**The One Spot Rule.** The spot under the top bar's right end holds one panel at a time: «Что не так», «Вход устарел» and «Уведомления» take turns, and opening one closes whichever is there.

**The Seen Here Rule.** SoundCloud has no "seen" for notifications, so the bell's dot answers to what was shown in Cloudify, on this computer and per account, measured by SoundCloud's own times rather than this computer's clock. The bell's dot shows notifications newer than the newest one the panel showed, so one that arrived after the list was fetched still counts as new; while the panel is open the rows that came after the last look carry a small dot (the very first look marks none: everything would be new). Nothing is marked on SoundCloud, and losing what is remembered costs a dot, nothing more.

### Held Part
A part SoundCloud did not fill keeps its shape: its own skeleton at 45 % opacity, not interactive, with one smoke pill over its top-left corner (14 px in): 36 px, black at 86 % with the rim and a 12 px backdrop blur, bold 13.5px white, a 16 px `glow-1` icon. It reads «Не загрузилось · что случилось», «Догрузится, когда появится сеть», «Догрузится через N с», «Загрузится после входа · войти снова» or «Сломалось · что случилось»; the links are `glow-1` 800, underlined on hover, and open the problem's card in «Что не так» or the sign-in sheet. Under a list that loaded part way, the pill stands alone 12 px below the list («Загрузилось не всё», «Остальное догрузится…»).
- **Crash boundaries:** each page, each library view, each shelf, each home section and the player bar is its own part; one that throws shows its held frames and «Что не так» offers «Перезапустить», which mounts it afresh. The queue and the key help simply close and offer the same. If the window's frame itself breaks, a full-window «Сломалось» on ground (display type, a 17px lead, a 54 px white «Перезапустить окно» and the error in a mono well) is the last resort.

**The Kept Shape Rule.** A part that failed is never replaced by a message: it keeps its size and skeleton at 45 % so the page does not jump, and fills in where it stands when it comes back. One broken part never takes the page down.

### Diary Page
«Дневник» on the light: the word, one lead line («Что играло в Cloudify — по дням и частям суток…»), then a facts row. Its first fact is not a control: «Только на этом компьютере» in bold white at 80 % with a 17 px laptop icon and the lead's text shadow, standing on the light as a plain statement. Then the two setting chips (see Chips); the view chips «Дни» and «Статистика» come first in the row (see Diary Stats). Under them the sticky row: the filter well («Найти в дневнике», searching titles and artists, 200 ms after typing stops, opening every part in full while it finds) and the day strip.
- **Loading:** quiet `panel` shapes in the diary's rhythm (a day title bar, then a part with five row shapes), pulsing.
- **Nothing found:** the stage note «В дневнике нет «…». Ищется по названию трека и артисту.»
- **Failed:** the held part over the same shapes (see Held Part).

### Day Strip
The last weeks beside the find well, one bar per day by minutes heard (the most-heard day in view is 30 px, no day under 3 px), the day of the month under each in 10.5px bold figures: weekends `fg-muted`, weekdays faint. A heard day's bar is white at 26 % (50 % on hover); a day with nothing is white at 8 % and cannot be pressed. The day on screen is lit: its column becomes a smoke pill with the rim (8 px corners), its bar fills `glow-1` → `glow-2` from the top, its date turns white. Pressing a day brings it in page by page if it is not read yet and scrolls to it. Each day's title says its name and minutes, or «ничего не играло».

### Day Section
A header, then the day's parts, newest first (evening, day, morning, night). The header: the date in Section type («Сегодня», «Вчера», else the weekday; the date after it in `fg-muted`, with the year once it is not this one), its facts in 13px faint figures («3 ч 16 мин музыки · 89 треков», «меньше минуты» for a day just begun), and at the right, when the place is known, a 15 px sun with «8:12–16:36 · светло 8 ч 24 мин».

### Part Block
A part of a day as a `panel` block, 22 px corners, 6 px padding, 12 px apart.
- **Head (52 px):** a 36 px white round with an ink play icon (1.06 on hover, 0.95 on press) that plays the part again; the name in Manrope 800 at 15.5px («Ночь на 4-е»: a night belongs to the day it ends in; «Утро», «День», «Вечер»); its facts in 13px faint figures («00:22–03:41 · 89 треков · 3 ч 16 мин»); at the right the sky it mostly played under, a 15 px icon and 12.5px faint word («светло», «сумерки», «темно»), when the place is known.
- **Rows:** seven, then a 32 px white-10 % pill «Ещё N треков» with a chevron (white at 16 % on hover), set in under the rows' titles (66 px in), that opens the rest.

### Play Row
One play, in a 56 px grid with 12 px between parts, 12 px corners, 10 px side padding: the time it started (46 px, right-aligned, 12.5px faint figures), the 44 px cover (9 px corners), the title (14.5px 800, one line, its full name as a tooltip) with the artist under it (a muted 13px link that opens them), then, when the stage is wide enough (from 896 px), where it came from in 12.5px faint («из лайков», «подборка», «поиск «…»», «радио · …», «из дневника · …»), with « · ты добавил» in `glow-1` for a track added by hand; then how it ended; last a 32 px × round that shows on hover or focus. The whole row plays its part from here (the one sounding pauses); hover or focus tints it white at 4 % and lays the play veil (black at 45 %) on the cover. The row that is sounding has its title in `glow-1` and a black-55 % veil with a `glow-1` sound icon (pause on hover).
- **Ending:** a 44 px heard-bar (4 px, white at 12 %) filled to how far it got (never under 4 %), then the words. Played to the end: «дослушал» in white with a `glow-1` → `glow-2` fill, a 13 px repeat icon when it was started again. Left early: «пропустил на 0:12», ««не то» на 0:05», «остановил на 2:30» in `fg-muted` with a white-42 % fill, and the cover and the title column at 62 % until pointed at. Sounding now: «играет · 0:31» or «на паузе · 0:31» in `glow-1` with the glow fill, read from the player four times a second. A heart filled `glow-1` follows when it was liked while it played, and a 13 px `glow-1` thumbs-up when «больше такого» was pressed during it.
- **×:** takes the play out at once and says so in the player notice with «Вернуть»; nothing asks first.

### Diary Panels
«Сколько хранить» and «Где ты» drop 8 px under their chip (over it when there is no room), in the floating-menu material: 340 px, `panel`, `line` border, 16 px corners, 8 px padding, the floating-menu shadow, held between the top bar and the player bar and scrolling inside. The title in Unbounded 700 at 15px, a muted 13px line saying what it does, then 40 px options (12 px corners, bold muted; white at 6 % on hover or focus; the chosen one white at 10 % with a 17 px `glow-1` check). Arrows move between options; Escape, a press outside, a resize or a scroll close it and give the focus back to the chip.
- **Сколько хранить:** «30 дней», «180 дней», «Год», «Всегда»; a `line` rule; then «Стереть дневник» with the count in faint figures. Pressing it asks once, in place of that row: «Сотру N записей. Вернуть их будет нельзя.», a 34 px white pill «Стереть» (1.03 / 0.97, focused) and a 34 px white-10 % pill «Не надо».
- **Где ты:** a 38 px veil city field (19 px corners, white at 10 % on focus, focused on open; Enter takes the first match), «По часовому поясу» with the zone's city in faint, the matching cities, «Такого города нет в списке — выбери ближайший большой.» when none match, and a faint 12px note that the city counts for new plays only.

### Empty Diary
A `panel` card (22 px corners, 26 / 28 px padding, at most 640 px) on the ground under the row: «Пока здесь пусто» in 17px 800, a muted 14.5px paragraph saying what the diary will hold and that it stays on this computer, and the white primary pill «Включить подборку» 20 px under it.

### Diary Stats
«Статистика» is the diary read as numbers, under the period chips. Only counts of what the diary wrote down; nothing is estimated.
- **Headline:** how much music was really heard, in Manrope 800 at `clamp(44px, 7cqi, 76px)` with the display word's text shadow («12 ч 40 мин»), «музыки на этой неделе» in the lead's 17px white at 80 % under it, then one muted 14.5px line against the period before up to the same moment («На 2 ч больше, чем на прошлой неделе к этому времени»; «Сравнить пока не с чем…» when the diary does not reach back; for all time, how many days the diary holds). Beside it (under it below 1024 px of stage) three 18 px-corner `panel` tiles: plays with different tracks, «5 из 7» days with music, days in a row with music and the record. Figures 26 px 800 tabular, labels 13px muted, notes 12.5px faint.
- **Cards:** `panel`, 22 px corners, the title in Unbounded 700 at 15px. Two columns from 896 px of stage (artists and tracks at the left; when, endings and sources at the right), one below.
- **Artists:** up to six, a 44 px round face and the name opening the artist, «12 прослушиваний · 1 ч 10 мин» in 12.5px faint, and a 4 px bar of heard time against the first (tint 12 % track, `glow-1` → `glow-2` fill).
- **Tracks:** up to ten, rows like the diary's Play Row (rank in faint figures, 44 px cover with the play veil, title and artist, «3 раза · 10 мин»). The whole row plays the list from there as «Из дневника · самое слушаемое за неделю»; the one sounding pauses.
- **When:** «Больше всего — вечером, по пятницам» in 17px 800, then 24 hour bars (96 px tall, 2 px apart) and 7 weekday bars (64 px, 8 px apart) from one baseline, to scale with the largest: tint 26 % (50 % on hover), the most-heard part of the day and weekday lit `glow-1` → `glow-2`, nothing as a 2 px tint-8 % stub. Under the hours, four quarters marked with their first hour and part name; under the weekdays, short names (weekends muted). Each bar says its value as a tooltip and to a screen reader. A faint note says a track counts in the hour it started.
- **Endings:** «До конца — 62 %», one 10 px bar split by how plays ended with 2 px gaps (to the end in the glow, skipped tint 42 %, stopped or still playing tint 14 %), and a legend with swatches, counts and percents that always add up to 100.
- **Sources:** each kind of queue («Подборка», «Лайки», «Плейлисты», …) with its percent of heard time and a 4 px bar.
- **Empty period:** the empty diary's card: «Пока мало прослушиваний», what stats count, and «Показать за всё время» when there is something older, else «Включить подборку».
- **Loading / failed:** quiet panel shapes; the held part over them.

**The Own Order Rule.** A part plays again as it was heard: oldest first, from the row pressed (or the first) onward, skipping only what can no longer play; the player names it («Из дневника · ночь на 4-е»), and what plays is written down again.

**The Honest Ending Rule.** A play says how it ended, in words and as a bar of how far it got. Only the play the player is on reads live; an open play the player is not on (the window closed or reloaded mid-song) reads as stopped where it stopped, which is how it will be written.

**The Said Where Rule.** The diary says where it is kept and what its light is reckoned from: «Только на этом компьютере» stands on the light, and a place guessed from the time zone says «· по часовому поясу» until a city is named.

## Do's and Don'ts

### Do:
- **Do** take every accent from `--glow-1`/`--glow-2`/`--glow-3`; let a cover change the whole window.
- **Do** keep the ground near-black (`#08080a`) and separate surfaces by tonal steps (ground, dock, panel, panel-hover).
- **Do** make the primary action a white pill with ink text, and give secondary actions on the light the smoky fill with a 1 px inner rim.
- **Do** set the one big word in Unbounded 800 scaled to its container, and everything else in Manrope at 600 or heavier.
- **Do** show real artwork wherever a track, playlist or person appears, with the quiet tile fallback.
- **Do** put grain over any surface that shows the light, and fade the light's edges.
- **Do** stop or slow every running animation when the window is hidden, off screen, paused or under reduced motion.
- **Do** say in the interface why something does not work (region, Go+ preview, offline, expired sign-in), on the row or tile and before play: unplayable covers are dimmed and disabled with the reason as their second line; Go+ previews carry their chip.
- **Do** let a page's own light take the colours of what is pointed at or opened, and give it back when the pointer leaves.
- **Do** window any list that can run into thousands, and keep the actions row in reach while it scrolls.
- **Do** let a cover that leaves grey out in its own place before the rest close up, and draw any bigger change at once (The Small Change Rule).
- **Do** keep a long list's way to its ends and through its months on the still overlay at the window's edge, the month handle asleep until the page scrolls.
- **Do** lead a search with its answer: the artist it names, by the strict test of The Answer First Rule, else the query and its tracks; show found tracks as rows, so a long title can be read.
- **Do** offer only filter choices the results hold, with their counts.
- **Do** read hotkeys by physical key and keep them quiet while typing; name each control's key in its title, and in the command line show each command's keys on its row.
- **Do** keep what needs SoundCloud listed in the command line while offline, marked «нужна сеть» with its reason, and say where the line looks.
- **Do** say what really happened and what will happen: «Уже играло» only for what played, and how the queue ends where it ends.
- **Do** bring the last queue back after a restart, paused where it stopped, and point at that place only for a moment, over the place itself; nothing plays by itself.
- **Do** gather everything that went wrong in the status button and «Что не так», and show the button only while something is wrong.
- **Do** say in a notification what it was about («лайкнул твой трек «…»»), and say so plainly when SoundCloud did not tell.
- **Do** let the inbox's dots answer to what was looked at here, per account, and keep them still: a dot waits, it never counts or pulses.
- **Do** keep a failed or broken part's shape as its skeleton at 45 % with one smoke pill, and grey the light while there is no network or sign-in.
- **Do** say how each play ended («дослушал», «пропустил на 0:12») with a bar of how far it got, and play a part again in its own order.
- **Do** let the selection explain itself only from what the diary holds now: why this track, why a source is empty and when it fills, how much is learned, «правила по умолчанию» before anything is.
- **Do** show a track once in the feed however many times it came in, with who reposted it, and keep the rows in place as the feed pages in.
- **Do** give SoundCloud's rows Russian names only where the row is known, and keep an unknown row's own title.

### Don't:
- **Don't** add a fixed brand accent, SoundCloud's orange as a UI colour, or Yandex Music's signature yellow; a mood turn must never produce yellow.
- **Don't** put borders around cards or tiles; `line` belongs only to the player bar's top edge, floating menus and the command line (and the rules inside them), the sheets over the player and the rule under a list's column heads.
- **Don't** add a second search box; the top bar's well is the command line's door.
- **Don't** put veil wells on the light; there they are smoke with a rim.
- **Don't** hide a track's name until hover; the caption under a cover is always there.
- **Don't** give flat panels drop shadows.
- **Don't** set track titles, buttons or sentences in Unbounded, or use Manrope below 600.
- **Don't** use stroked outline-only or square-cornered buttons; actions are filled pills and circles, or bare muted icons and text.
- **Don't** let colour transitions jump or the light run at full frame rate while idle.
- **Don't** add eyebrow labels or kickers above titles; a section is named by its title alone.
- **Don't** stand a permanent rail of years or months beside a wall; the month handle sleeps until the page scrolls.
- **Don't** take a Cmd or Ctrl shortcut for a hotkey (beyond the app's own ⌘K, ⌘F and ⌘ ,), or let a single-key hotkey fire while someone types.
- **Don't** put an error panel, banner or retry button in place of a part that failed, or offer «Повторить» where asking again cannot help.
- **Don't** mark anything read on SoundCloud.
- **Don't** open two panels under the top bar at once.
