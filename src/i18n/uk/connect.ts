import type { Words } from "@/i18n";

export const connect: Words["connect"] = {
  title: "Підключення",
  lastfm: {
    title: "Last.fm",
    about:
      "Записує до твого профілю Last.fm, що ти слухаєш. Працює за твоїм власним ключем: у Cloudify свого немає.",
    keys: "Ключ і секрет",
    keysSaved:
      "Ключ і секрет збережено в захищеному сховищі системи. Назад у вікно вони не повертаються.",
    keysNone:
      "Ключ безкоштовно створюється на last.fm/api/account/create (назви застосунок як хочеш). Він і секрет лежать лише в захищеному сховищі системи.",
    keyPlaceholder: "API key",
    secretPlaceholder: "Shared secret",
    save: "Зберегти",
    signIn: "Увійти",
    signInHint: "Відкриється last.fm: дозволь доступ і повернись сюди.",
    waiting: "Чекаю, поки ти дозволиш доступ на last.fm…",
    allowed: "Я дозволив",
    notYet: "last.fm ще не отримав дозволу. Дозволь на сторінці, що відкрилась, і натисни ще раз.",
    connectedAs: (user: string) => `Підключено: ${user}`,
    queued: (n: number) => (n > 0 ? `· чекає на надсилання: ${n}` : ""),
    disconnect: "Відключити",
    disconnectHint: "Забуває ключ, секрет і вхід.",
    rules:
      "Запис іде, коли почуто половину треку або 4 хвилини; треки коротші за 30 секунд не рахуються. Надходять лише виконавець, назва, тривалість і час початку — більше нічого.",
    failed: (why: string) => `Last.fm не відповів: ${why}`,
  },
  discord: {
    title: "Discord",
    switchName: "Показувати в Discord, що грає",
    switchHint:
      "«Слухає …» у твоєму профілі Discord: назва, виконавець, обкладинка й час. Іде через застосунок Discord на цьому комп’ютері, він має бути запущений.",
    idName: "Номер застосунку Discord",
    idHint:
      "Створи застосунок на discord.com/developers/applications і встав його Application ID — це не секрет.",
    idPlaceholder: "Application ID",
    needsId: "Увімкнено, але номера застосунку немає — статус не з’явиться.",
  },
};
