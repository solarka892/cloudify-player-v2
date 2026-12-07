import { area } from "@/i18n/area";
import { decimalIn } from "@/i18n/numbers";
import { enPlural, ruPlural } from "@/i18n/plural";

// «Звук»: the sound desk — the equaliser and its presets, levelling, the
// night mode, the balance, the crossfade and the dancing light.

/** How a band is named under its slider: «31», «1к», «16к». */
const bandRu = (hz: number) => (hz >= 1000 ? `${hz / 1000}к` : String(hz));
const bandEn = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : String(hz));

export const sound = area({
  ru: {
    title: "Звук",
    direct: "Звук идёт напрямую — эквалайзер и переходы отдыхают",
    why: (reason: string) => `Почему: ${reason}.`,
    /** Puts the sound back through the equaliser after it gave silence. */
    retry: "Попробовать снова",
    /** Why the sound goes around the equaliser. */
    reasons: {
      noWebAudio: "в этом окне нет Web Audio",
      silence: "через эквалайзер шла тишина — звук идёт напрямую, без него",
    },
    closeHint: "Закрыть (Esc)",
    equaliser: "Эквалайзер",
    presetsLabel: "Готовые настройки",
    /** Bands moved by hand, no preset any more. */
    custom: "Своё",
    presets: {
      flat: "Ровно",
      bass: "Больше баса",
      "less-bass": "Меньше баса",
      vocal: "Голос",
      bright: "Ярче",
      electronic: "Электроника",
      rock: "Рок",
      hiphop: "Хип-хоп",
      acoustic: "Акустика",
      quiet: "Тихо и мягко",
    },
    preampShort: "Пред.",
    preamp: "Предусилитель",
    band: bandRu,
    /** A band's slider for a screen reader: «1к Гц». */
    bandName: (hz: number) => `${bandRu(hz)} Гц`,
    db: (value: string) => `${value} дБ`,
    equaliserHint: "Двойной щелчок по ползунку возвращает его к нулю. Стрелки — по полдецибела.",
    volume: "Громкость",
    level: "Одинаковая громкость",
    levelOff:
      "Каждый трек звучит одинаково громко: приложение меряет его громкость и подстраивает.",
    levelDirect: "Сейчас звук идёт напрямую, и выровнять его не выйдет.",
    levelMeasuring: "Меряю, насколько громкий этот трек…",
    levelFine: "Этот трек и так звучит как надо.",
    /** What levelling did to the playing track; below zero it was turned down. */
    levelChanged: (gainDb: number) =>
      `Этот трек ${gainDb < 0 ? "громче" : "тише"} обычного — ${gainDb < 0 ? "тише" : "громче"} на ${decimalIn("ru", Math.abs(gainDb), 1)} дБ.`,
    night: "Ночной режим",
    nightHint: "Тихое громче, громкое тише — чтобы не крутить громкость ночью и в дороге.",
    balance: "Баланс",
    /** −1 (left) … +1 (right). */
    balanceAt: (value: number) =>
      value === 0
        ? "Звук по центру"
        : `${value < 0 ? "Левее" : "Правее"} на ${Math.round(Math.abs(value) * 100)} %`,
    balanceHint: (at: string) => `${at}. Двойной щелчок — по центру.`,
    left: "Л",
    right: "П",
    transitions: "Переходы и свет",
    crossfade: "Плавный переход",
    crossfadeAt: (seconds: number) => (seconds === 0 ? "выключен" : `${seconds} с`),
    crossfadeOff: "Выкл",
    seconds: (seconds: number) => `${seconds} с`,
    crossfadeHint: (seconds: number) =>
      seconds === 0
        ? "Следующий трек уже готов и начинается сразу, без паузы."
        : `Конец трека и начало следующего звучат вместе ${seconds} ${ruPlural(seconds, ["секунду", "секунды", "секунд"])}.`,
    dancing: "Свет пляшет под музыку",
    dancingHint:
      "Лента света двигается под сам звук — бас, середину и верха, — а не под очертание волны.",
  },
  en: {
    title: "Sound",
    direct: "Playing directly: the equalizer and transitions are off for now",
    why: (reason: string) => `Why: ${reason}.`,
    retry: "Try again",
    reasons: {
      noWebAudio: "this window has no Web Audio",
      silence: "the equalizer gave only silence, so the sound goes directly, without it",
    },
    closeHint: "Close (Esc)",
    equaliser: "Equalizer",
    presetsLabel: "Presets",
    custom: "Custom",
    presets: {
      flat: "Flat",
      bass: "More bass",
      "less-bass": "Less bass",
      vocal: "Vocals",
      bright: "Brighter",
      electronic: "Electronic",
      rock: "Rock",
      hiphop: "Hip-hop",
      acoustic: "Acoustic",
      quiet: "Soft and quiet",
    },
    preampShort: "Pre",
    preamp: "Preamp",
    band: bandEn,
    bandName: (hz: number) => (hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`),
    db: (value: string) => `${value} dB`,
    equaliserHint:
      "Double-click a slider to set it back to zero. Arrow keys move it by half a decibel.",
    volume: "Volume",
    level: "Even volume",
    levelOff: "Every track plays equally loud: the app measures its loudness and adjusts it.",
    levelDirect: "Sound is going out directly right now, so it can't be evened out.",
    levelMeasuring: "Measuring how loud this track is…",
    levelFine: "This track already sounds just right.",
    levelChanged: (gainDb: number) =>
      `This track is ${gainDb < 0 ? "louder" : "quieter"} than usual: turned ${gainDb < 0 ? "down" : "up"} by ${decimalIn("en", Math.abs(gainDb), 1)} dB.`,
    night: "Night mode",
    nightHint:
      "Quiet parts louder, loud parts quieter, so you don't keep reaching for the volume at night or on the go.",
    balance: "Balance",
    balanceAt: (value: number) =>
      value === 0
        ? "Centered"
        : `${Math.round(Math.abs(value) * 100)}% to the ${value < 0 ? "left" : "right"}`,
    balanceHint: (at: string) => `${at}. Double-click to center.`,
    left: "L",
    right: "R",
    transitions: "Transitions and light",
    crossfade: "Crossfade",
    crossfadeAt: (seconds: number) => (seconds === 0 ? "off" : `${seconds} s`),
    crossfadeOff: "Off",
    seconds: (seconds: number) => `${seconds} s`,
    crossfadeHint: (seconds: number) =>
      seconds === 0
        ? "The next track is ready and starts right away, with no gap."
        : `The end of a track and the start of the next play together for ${seconds} ${enPlural(seconds, ["second", "seconds"])}.`,
    dancing: "Light dances to the music",
    dancingHint:
      "The ribbon of light moves to the sound itself (bass, mids and highs), not to the outline of the waveform.",
  },
});
