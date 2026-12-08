import { area } from "@/i18n/area";

// «Сейчас играет»: the playing track across the whole window, its «…» menu
// and the visualizer.

export const fullscreen = area({
  ru: {
    title: "Сейчас играет",
    collapse: "Свернуть",
    collapseHint: "Свернуть (Esc)",
    more: "Ещё",
    /** What the right side shows. */
    show: "Показывать",
    sides: { lyrics: "Текст", visualizer: "Визуализатор" },
    light: "Свет",
    lights: { glow: "Свечение", cover: "Обложка" },
    strength: "Сила",
    strengthLabel: "Сила света",
    openTrack: "Открыть трек",
    goToArtist: "Перейти к артисту",
    /** Under the visualizer while the sound goes around the equaliser. */
    directNote: "Звук идёт напрямую, мимо эквалайзера, поэтому полосы стоят.",
  },
  en: {
    title: "Now playing",
    collapse: "Collapse",
    collapseHint: "Collapse (Esc)",
    more: "More",
    show: "Show",
    sides: { lyrics: "Lyrics", visualizer: "Visualizer" },
    light: "Light",
    lights: { glow: "Glow", cover: "Cover" },
    strength: "Strength",
    strengthLabel: "Light strength",
    openTrack: "Open track",
    goToArtist: "Go to artist",
    directNote: "Sound goes out directly, around the equalizer, so the bars stand still.",
  },
});
