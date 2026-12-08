import type { Words } from "@/i18n";
import { decimalIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const bandBe = (hz: number) => (hz >= 1000 ? `${hz / 1000}к` : String(hz));

export const sound: Words["sound"] = {
  title: "Гук",
  direct: "Гук ідзе напрамую — эквалайзер і пераходы адпачываюць",
  why: (reason: string) => `Чаму: ${reason}.`,
  retry: "Паспрабаваць зноў",
  reasons: {
    noWebAudio: "у гэтым акне няма Web Audio",
    silence: "праз эквалайзер ішла цішыня — гук ідзе напрамую, без яго",
  },
  closeHint: "Закрыць (Esc)",
  equaliser: "Эквалайзер",
  presetsLabel: "Гатовыя налады",
  custom: "Сваё",
  presets: {
    flat: "Роўна",
    bass: "Больш басу",
    "less-bass": "Менш басу",
    vocal: "Голас",
    bright: "Ярчэй",
    electronic: "Электроніка",
    rock: "Рок",
    hiphop: "Хіп-хоп",
    acoustic: "Акустыка",
    quiet: "Ціха і мякка",
  },
  preampShort: "Перад.",
  preamp: "Перадузмацняльнік",
  band: bandBe,
  bandName: (hz: number) => `${bandBe(hz)} Гц`,
  db: (value: string) => `${value} дБ`,
  equaliserHint: "Падвойны шчаўчок па паўзунку вяртае яго да нуля. Стрэлкі — па паўдэцыбела.",
  volume: "Гучнасць",
  level: "Аднолькавая гучнасць",
  levelOff: "Кожны трэк гучыць аднолькава гучна: праграма мерае яго гучнасць і падладжвае.",
  levelDirect: "Зараз гук ідзе напрамую, і выраўнаваць яго не выйдзе.",
  levelMeasuring: "Мераю, наколькі гучны гэты трэк…",
  levelFine: "Гэты трэк і так гучыць як трэба.",
  levelChanged: (gainDb: number) =>
    `Гэты трэк ${gainDb < 0 ? "гучнейшы" : "цішэйшы"} за звычайны — ${gainDb < 0 ? "цішэй" : "гучней"} на ${decimalIn("be", Math.abs(gainDb), 1)} дБ.`,
  night: "Начны рэжым",
  nightHint: "Ціхае гучней, гучнае цішэй — каб не круціць гучнасць ноччу і ў дарозе.",
  balance: "Баланс",
  balanceAt: (value: number) =>
    value === 0
      ? "Гук па цэнтры"
      : `${value < 0 ? "Лявей" : "Правей"} на ${Math.round(Math.abs(value) * 100)} %`,
  balanceHint: (at: string) => `${at}. Падвойны шчаўчок — па цэнтры.`,
  left: "Л",
  right: "П",
  transitions: "Пераходы і святло",
  crossfade: "Плаўны пераход",
  crossfadeAt: (seconds: number) => (seconds === 0 ? "выключаны" : `${seconds} с`),
  crossfadeOff: "Выкл",
  seconds: (seconds: number) => `${seconds} с`,
  crossfadeHint: (seconds: number) =>
    seconds === 0
      ? "Наступны трэк ужо гатовы і пачынаецца адразу, без паўзы."
      : `Канец трэка і пачатак наступнага гучаць разам ${seconds} ${ruPlural(seconds, ["секунду", "секунды", "секунд"])}.`,
  dancing: "Святло танцуе пад музыку",
  dancingHint:
    "Стужка святла рухаецца пад сам гук — бас, сярэдзіну і верхі, — а не пад абрыс хвалі.",
};
