import type { QueueSource } from "@/features/player/store";
import type { Words } from "@/i18n";

// How the player names where its queue came from. The queue keeps only the
// kind (and a title); the words are made when drawn, in the language `t` speaks.

/** Under the playing title in the bar: «из лайков», «радио · …». */
export function from(t: Words, source: QueueSource | null): string {
  const words = t.player.from;
  switch (source?.kind) {
    case "selection":
      // Plainly: «подборка по „…“» is said on the home while it stands (it fades, the queue's
      // title would not), with a cross to let it go.
      return words.selection;
    case "likes":
      return words.likes;
    case "playlist":
      return words.playlist(source.title);
    case "reposts":
      return words.reposts;
    case "artist":
      return words.artist(source.title);
    case "station":
      return words.station(source.title);
    case "search":
      return words.search(source.title);
    case "diary":
      return words.diary(source.title);
    case "feed":
      return words.feed;
    case "notifications":
      return words.notifications;
    case "messages":
      return words.messages(source.title);
    case "downloads":
      return words.downloads;
    case "files":
      return words.files;
    default:
      return "";
  }
}

/** The queue sheet's line about the whole queue: «Из лайков», «Подборка», «Радио · …». */
export function fromTitle(t: Words, source: QueueSource | null): string {
  const words = t.player.fromTitle;
  switch (source?.kind) {
    case "selection":
      // Plainly: «подборка по „…“» is said on the home while it stands (it fades, the queue's
      // title would not), with a cross to let it go.
      return words.selection;
    case "likes":
      return words.likes;
    case "playlist":
      return words.playlist(source.title);
    case "reposts":
      return words.reposts;
    case "history":
      return words.history;
    case "diary":
      return words.diary(source.title);
    case "artist":
      return words.artist(source.title);
    case "station":
      return words.station(source.title);
    case "search":
      return words.search(source.title);
    case "feed":
      return words.feed;
    case "notifications":
      return words.notifications;
    case "messages":
      return words.messages(source.title);
    case "downloads":
      return words.downloads;
    case "files":
      return words.files;
    default:
      return "";
  }
}

/** The name over the list's own tracks in the queue: «Дальше из лайков». */
export function aheadFrom(t: Words, source: QueueSource | null): string {
  const words = t.player.nextFrom;
  switch (source?.kind) {
    case "selection":
      // Plainly: «подборка по „…“» is said on the home while it stands (it fades, the queue's
      // title would not), with a cross to let it go.
      return words.selection;
    case "likes":
      return words.likes;
    case "playlist":
      return words.playlist(source.title);
    case "reposts":
      return words.reposts;
    case "history":
      return words.history;
    case "artist":
      return words.artist(source.title);
    case "station":
      return words.station(source.title);
    case "search":
      return words.search(source.title);
    case "diary":
      return words.diary(source.title);
    case "feed":
      return words.feed;
    case "notifications":
      return words.notifications;
    case "messages":
      return words.messages(source.title);
    case "downloads":
      return words.downloads;
    case "files":
      return words.files;
    default:
      return words.other;
  }
}
