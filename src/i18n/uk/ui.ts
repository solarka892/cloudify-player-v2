import type { Words } from "@/i18n";

export const ui: Words["ui"] = {
  errors: {
    network: "Немає зв'язку з SoundCloud. Перевір інтернет.",
    unauthorized: "Вхід застарів: SoundCloud більше не приймає старий ключ. Увійди знову.",
    "sign-in-required": "Спочатку потрібно увійти в SoundCloud.",
    "bot-filtered":
      "SoundCloud не пустив: спрацював його захист від ботів. З твоїм входом усе гаразд.",
    forbidden: "SoundCloud не дав до цього доступу.",
    "not-found": "На SoundCloud цього більше немає.",
    "rate-limited": "SoundCloud просить зачекати: забагато запитів поспіль.",
    "not-available":
      "Тут це не зіграє: SoundCloud не віддає трек у твоєму регіоні або без захисту.",
    "client-id": "Не вдалося підключитися: SoundCloud щось змінив у себе.",
    "invalid-input": "Це не схоже на ключ входу SoundCloud.",
    keychain: "Система не дала зберегти вхід у в'язку ключів.",
    storage: "Файл щоденника на цьому комп'ютері не відкривається або не записується.",
    decode: "SoundCloud відповів щось незрозуміле.",
    api: "SoundCloud відповів щось незрозуміле.",
  },
  badges: {
    blocked: "не у твоєму регіоні",
    unplayable: "тут не грає",
    protected: "захищено лейблом",
    preview: "Go+ · 30 с",
  },
};
