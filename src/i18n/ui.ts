import { area } from "@/i18n/area";

// The words of src/ui: what went wrong in plain words, and why a track won't
// play in full.

export const ui = area({
  ru: {
    /** What went wrong, by the error's kind — never a status code. An app error says itself. */
    errors: {
      network: "Нет связи с SoundCloud. Проверь интернет.",
      unauthorized: "Вход устарел: SoundCloud больше не принимает старый ключ. Войди заново.",
      "sign-in-required": "Сначала нужно войти в SoundCloud.",
      "bot-filtered":
        "SoundCloud не пустил: сработала его защита от ботов. С твоим входом всё в порядке.",
      forbidden: "SoundCloud не дал к этому доступа.",
      "not-found": "На SoundCloud этого больше нет.",
      "rate-limited": "SoundCloud просит подождать: слишком много запросов подряд.",
      "not-available":
        "Здесь это не сыграет: SoundCloud не отдаёт трек в твоём регионе или без защиты.",
      "client-id": "Не получилось подключиться: SoundCloud что-то поменял у себя.",
      "invalid-input": "Это не похоже на ключ входа SoundCloud.",
      keychain: "Система не дала сохранить вход в связку ключей.",
      storage: "Файл дневника на этом компьютере не открывается или не записывается.",
      decode: "SoundCloud ответил что-то непонятное.",
      api: "SoundCloud ответил что-то непонятное.",
    },
    /** Why a track won't play in full, said on it before anyone presses play. */
    badges: {
      blocked: "не в твоём регионе",
      unplayable: "не играет здесь",
      protected: "защищён лейблом",
      preview: "Go+ · 30 с",
    },
  },
  en: {
    errors: {
      network: "Can't reach SoundCloud. Check your internet connection.",
      unauthorized: "Sign-in expired: SoundCloud no longer accepts the old key. Sign in again.",
      "sign-in-required": "Sign in to SoundCloud first.",
      "bot-filtered": "SoundCloud blocked it: its bot protection kicked in. Your sign-in is fine.",
      forbidden: "SoundCloud didn't allow access to this.",
      "not-found": "This is no longer on SoundCloud.",
      "rate-limited": "SoundCloud asks you to wait: too many requests in a row.",
      "not-available":
        "This won't play here: SoundCloud won't serve the track in your region or without copy protection.",
      "client-id": "Couldn't connect: SoundCloud changed something on its end.",
      "invalid-input": "This doesn't look like a SoundCloud sign-in key.",
      keychain: "The system wouldn't save the sign-in to the keychain.",
      storage: "The diary file on this computer can't be opened or written to.",
      decode: "SoundCloud's answer didn't make sense.",
      api: "SoundCloud's answer didn't make sense.",
    },
    badges: {
      blocked: "not in your region",
      unplayable: "won't play here",
      protected: "protected by the label",
      preview: "Go+ · 30 s",
    },
  },
});
