import type { Words } from "@/i18n";
import { decimalIn } from "@/i18n/numbers";
import { ruPlural } from "@/i18n/plural";

const bandUk = (hz: number) => (hz >= 1000 ? `${hz / 1000}к` : String(hz));

export const sound: Words["sound"] = {
  title: "Звук",
  direct: "Звук іде напряму — еквалайзер і переходи відпочивають",
  why: (reason: string) => `Чому: ${reason}.`,
  retry: "Спробувати знову",
  reasons: {
    noWebAudio: "у цьому вікні немає Web Audio",
    silence: "крізь еквалайзер ішла тиша — звук іде напряму, без нього",
  },
  closeHint: "Закрити (Esc)",
  equaliser: "Еквалайзер",
  presetsLabel: "Готові налаштування",
  custom: "Своє",
  presets: {
    flat: "Рівно",
    bass: "Більше басу",
    "less-bass": "Менше басу",
    vocal: "Голос",
    bright: "Яскравіше",
    electronic: "Електроніка",
    rock: "Рок",
    hiphop: "Хіп-хоп",
    acoustic: "Акустика",
    quiet: "Тихо й м'яко",
  },
  preampShort: "Попер.",
  preamp: "Попередній підсилювач",
  band: bandUk,
  bandName: (hz: number) => `${bandUk(hz)} Гц`,
  db: (value: string) => `${value} дБ`,
  equaliserHint: "Подвійний клік по повзунку повертає його до нуля. Стрілки — по пів децибела.",
  volume: "Гучність",
  level: "Однакова гучність",
  levelOff: "Кожен трек звучить однаково гучно: застосунок міряє його гучність і підлаштовує.",
  levelDirect: "Зараз звук іде напряму, і вирівняти його не вийде.",
  levelMeasuring: "Міряю, наскільки гучний цей трек…",
  levelFine: "Цей трек і так звучить як треба.",
  levelChanged: (gainDb: number) =>
    `Цей трек ${gainDb < 0 ? "гучніший" : "тихіший"} за звичайний — ${gainDb < 0 ? "тихіше" : "гучніше"} на ${decimalIn("uk", Math.abs(gainDb), 1)} дБ.`,
  night: "Нічний режим",
  nightHint: "Тихе гучніше, гучне тихіше — щоб не крутити гучність уночі й у дорозі.",
  balance: "Баланс",
  balanceAt: (value: number) =>
    value === 0
      ? "Звук по центру"
      : `${value < 0 ? "Лівіше" : "Правіше"} на ${Math.round(Math.abs(value) * 100)} %`,
  balanceHint: (at: string) => `${at}. Подвійний клік — по центру.`,
  left: "Л",
  right: "П",
  transitions: "Переходи та світло",
  crossfade: "Плавний перехід",
  crossfadeAt: (seconds: number) => (seconds === 0 ? "вимкнено" : `${seconds} с`),
  crossfadeOff: "Вимк",
  seconds: (seconds: number) => `${seconds} с`,
  crossfadeHint: (seconds: number) =>
    seconds === 0
      ? "Наступний трек уже готовий і починається одразу, без паузи."
      : `Кінець треку й початок наступного звучать разом ${seconds} ${ruPlural(seconds, ["секунду", "секунди", "секунд"])}.`,
  dancing: "Світло танцює під музику",
  dancingHint:
    "Стрічка світла рухається під сам звук — бас, середину і верхи, — а не під обрис хвилі.",
};
