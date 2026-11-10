---
version: 1
slug: "src-features-command-commandline-tsx"
primary_target: "src/features/command/CommandLine.tsx"
related_targets: ["src/features/command","src/app/TopBar.tsx","src/app/Shell.tsx","src/features/player/hotkeys.ts"]
---

# Командная строка — ⌘K / Ctrl+K

Scope: the command line of the signed-in shell (`src/features/command/`): one field for commands and tracks, opened by ⌘K / Ctrl+K anywhere in the window or by pressing the top bar's field, which it replaces as the way into search. It finds the app's own commands (play, pause, skip, shuffle, the three repeat modes, mute, volume, seek, like, radio, the queue, «Подборка» and its moods, «Перемешать лайки», a part of a day again from the diary), places (the three tabs, the library's sections, the user's playlists and followings, the key help), the user's own tracks (every like, the play history, the diary), and hands a query over to SoundCloud's search. Mode: Operate.

Audience and job: the author and listeners like them, with music on for hours while doing something else. Asked 2026-11-05: they will use it for all four — play their own tracks, run player commands, go to sections, and search SoundCloud. The job: do it from the keyboard without leaving what they are doing, in a second, offline too.

Content: commands named as the app names them, each saying its state («сейчас выключен») and its own single key (the line teaches the hotkeys); tracks with their artist and how they are the user's («дослушал 5 из 6», «из лайков»); places with their face or icon; SoundCloud's completions and quick hits while online, then «Искать «…» на SoundCloud». The empty line offers what was run lately, what fits now (pause, next, repeat one…) and the recent searches.

Matching: forgives case, «ё», punctuation, typos (one per word up to six letters, two beyond), the other keyboard layout (`ghbdtn` → «привет», said in a line over the results, and SoundCloud gets what was meant), and Latin spelling of Russian (`magazin` → «Магазин»). Numbers answer at once: «громкость 30», «30 %», «1:30». A few letters prefer commands to songs; a command that borrows the playing track's name never outranks that track.

Honesty: everything searched is on this computer, and the line says so. Without a network, what needs one carries «нужна сеть», and Enter says why in the line's foot instead of pretending; the rest works as usual.

Constraints: 960×600 minimum window; 5 000 likes match in milliseconds and typing never waits; Escape closes and the focus goes back where it was; the window's single-key hotkeys stay quiet while the line is open.

History: on 2026-11-05 the user compared three live HTML prototypes on 588 real public SoundCloud tracks with a made-up diary (`.impeccable/mocks/command/`, launch entry `command-mocks`, :8773): «Посередине» (the roll's lead), «Ответ сразу» and «Из поля». They chose «Посередине», with the top bar's search and the command line as one field.

## Direction contract

THESIS: One line in the middle of the window answers everything the app can do and everything that is yours, grouped so a glance tells a command from a song; it never needs the network for what is already here, and it teaches the keys as it goes. Refuses the category defaults: a search box that only searches SoundCloud, and a bare command list that knows nothing of your music.

OWN-WORLD: The shell's world unchanged: a `panel` sheet with the `line` border, 22 px corners and the floating-menu shadow over the window dimmed to ground at 56 % with a 2 px blur; Manrope 600–800 only; group names in 12.5px faint 800; 48 px rows (52 px for tracks) with 12 px corners, white at 6 % for the active one; 36 px veil icon wells (10 px corners) that turn `glow-1` on `glow-1` 15 % when active, 36 px covers at 9 px corners, people round; matched letters in white over a 2 px underline of `glow-1` at 60 % (an edge in the music's colour that never outshouts the white letters); keycaps as in the key help; colour only from the playing cover.

STORY: Press ⌘K (or the field up top): the line opens over the dimmed page with «Недавнее», «Сейчас» and «Недавние поиски» (the last row «Забыть недавние поиски», reached like any other). Type «пофтор»: «Повтор: один трек — сейчас выключен · R»; Enter, the line closes and the player says «Повтор трека: этот трек по кругу». Type `vfufpby`: «Похоже на другую раскладку — ищу «магазин»», the user's «Магазин» tracks first; ⌘Enter puts one next. Offline: «нужна сеть» on what cannot play, and the foot says why.

FIRST VIEWPORT: Centred, 640 px wide (at most the window less 64 px), its top at max(76 px, 13 vh) under the top bar, never reaching the player bar. A 60 px field row (22 px search icon, `glow-1` once typed; the input in Manrope 700 at 17px (the lead's size); an Esc keycap) over a `line`; the groups scrolling inside; a 42 px foot over a `line`: where it searches at the left («У тебя и на SoundCloud» with a laptop; «Без сети — ищу у тебя на компьютере» with no network), the keys at the right (↑↓ as caps alone, Enter + its verb, ⌘Enter следующим for a track, Esc закрыть); the scope gives way first if it must.

FORM: «Посередине», #7 (the canon) of the seven on the ranked list, dealt as the lead by surface seed 9b5669b3 and chosen by the user from live prototypes over «Ответ сразу» (#3) and «Из поля» (#4). Signature interaction: while you type, rows that stay slide to their new place in 140 ms instead of blinking (none under reduced motion), and every command shows its own key at the right, so the line teaches the hotkeys it stands in for.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
