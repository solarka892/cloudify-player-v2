import type { Words } from "@/i18n";

export const ui: Words["ui"] = {
  errors: {
    network: "Няма сувязі з SoundCloud. Правер інтэрнэт.",
    unauthorized: "Уваход састарэў: SoundCloud больш не прымае стары ключ. Увайдзі зноў.",
    "sign-in-required": "Спачатку трэба ўвайсці ў SoundCloud.",
    "bot-filtered":
      "SoundCloud не пусціў: спрацавала яго абарона ад ботаў. З тваім уваходам усё ў парадку.",
    forbidden: "SoundCloud не даў да гэтага доступу.",
    "not-found": "На SoundCloud гэтага больш няма.",
    "rate-limited": "SoundCloud просіць пачакаць: занадта шмат запытаў запар.",
    "not-available":
      "Тут гэта не зайграе: SoundCloud не аддае трэк у тваім рэгіёне або без абароны.",
    "client-id": "Не атрымалася падключыцца: SoundCloud нешта змяніў у сябе.",
    "invalid-input": "Гэта не падобна на ключ уваходу SoundCloud.",
    keychain: "Сістэма не дала захаваць уваход у звязку ключоў.",
    storage: "Файл дзённіка на гэтым камп'ютары не адкрываецца або не запісваецца.",
    decode: "SoundCloud адказаў нешта незразумелае.",
    api: "SoundCloud адказаў нешта незразумелае.",
  },
  badges: {
    blocked: "не ў тваім рэгіёне",
    unplayable: "не грае тут",
    protected: "абаронены лейблам",
    preview: "Go+ · 30 с",
  },
};
