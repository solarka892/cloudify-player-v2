import type { QueryKey } from "@tanstack/react-query";
import { ApiError } from "@/api/invoke";
import { locale, tr } from "@/i18n";
import { describeError } from "@/ui/errors";

// What a problem says, in plain words: what broke, why, and what happens next.
// The words live in `src/i18n/problems.ts` and are read when a problem happens,
// so a problem keeps the language it was told in.

/** A part of the interface, named so a sentence about it agrees with it. */
export interface Part {
  name: string;
  /**
   * How its Russian name agrees: many, or one feminine / masculine / neuter
   * thing («Плейлисты не загрузились», «История не загрузилась»).
   */
  form: "pl" | "f" | "m" | "n";
}

export interface Words {
  title: string;
  /** Why, and what happens next. */
  text: string;
  /** A few words for the status button. */
  short: string;
}

/** «Вход устарел»: SoundCloud stopped taking the sign-in. */
export function expiredWords(): Words {
  return { ...tr().problems.expired };
}

/** Why SoundCloud did not answer as it should, as a sentence. */
function reason(error: ApiError): string {
  const reasons: Partial<Record<ApiError["kind"], string>> = tr().problems.reasons;
  return reasons[error.kind] ?? describeError(error);
}

/** A part SoundCloud did not give: all of it, or (`partial`) the rest of a long list. */
export function loadWords(part: Part, error: unknown, partial = false): Words {
  const failed = ApiError.from(error);
  if (failed.kind === "unauthorized" || failed.kind === "sign-in-required") return expiredWords();
  const words = tr().problems;
  if (failed.kind === "rate-limited") {
    return {
      title: words.wait,
      text: words.waitText(part, failed.retryAfterSecs),
      short: words.wait,
    };
  }
  if (failed.kind === "network") {
    return {
      title: partial ? words.notAll(part) : words.notInTime(part),
      text: words.offline(part),
      short: words.noConnection,
    };
  }
  const title = partial ? words.notAll(part) : words.notLoaded(part);
  return { title, text: reason(failed), short: title };
}

/** A part of the window that could not show itself: a bug in the app, not SoundCloud. */
export function crashWords(part: Part): Words {
  const words = tr().problems;
  const title = words.crashed(part);
  return { title, text: words.crashText, short: title };
}

/** Something the person did that did not happen: `what` says it, `why` is added from the error. */
export function actionWords(title: string, what: string, error: unknown, short = title): Words {
  const failed = ApiError.from(error);
  if (failed.kind === "unauthorized" || failed.kind === "sign-in-required") return expiredWords();
  return { title, text: `${what} ${reason(failed)}`, short };
}

/** A like or an unlike SoundCloud did not take. */
export function likeWords(trackTitle: string, liking: boolean, error: unknown): Words {
  const failed = ApiError.from(error);
  const words = liking ? tr().problems.like : tr().problems.unlike;
  if (failed.kind === "bot-filtered") {
    return { title: words.blocked, text: words.blockedText(trackTitle), short: words.title };
  }
  return actionWords(words.title, words.what(trackTitle), error);
}

// --- which part a query is ----------------------------------------------------

/**
 * The part of the interface a query fills, by its key; `null` for queries
 * nobody should hear about (suggestions while typing, a track's waveform, the
 * session, which has screens of its own).
 */
export function partOf(key: QueryKey): Part | null {
  const [head, second, third] = key;
  const names = tr().problems.parts;
  if (head === "library") {
    switch (second) {
      case "likes":
        return { name: names.likes, form: "pl" };
      case "history":
        return { name: names.history, form: "f" };
      case "playlists":
        return { name: names.playlists, form: "pl" };
      case "albums":
        return { name: names.albums, form: "pl" };
      case "liked-playlists":
        return { name: names.likedPlaylists, form: "pl" };
      case "reposts":
        return { name: names.reposts, form: "pl" };
      case "followings":
        return { name: names.followings, form: "pl" };
      default:
        return { name: names.library, form: "f" };
    }
  }
  if (head === "playlist" || head === "system-playlist") return { name: names.playlist, form: "m" };
  if (head === "home") {
    if (second === "feed") return { name: names.feed, form: "f" };
    return { name: names.selections, form: "pl" };
  }
  if (head === "artist") return { name: names.artistTop, form: "n" };
  // Without them the selection still plays from the likes; only the new finds are missing.
  if (head === "station" || head === "related") return { name: names.related, form: "pl" };
  if (head === "search") {
    if (second === "suggest" || second === "hits") return null;
    switch (third) {
      case "tracks":
        return { name: names.foundTracks, form: "pl" };
      case "users":
        return { name: names.foundUsers, form: "pl" };
      case "playlists":
        return { name: names.foundPlaylists, form: "pl" };
      case "albums":
        return { name: names.foundAlbums, form: "pl" };
      case "genres":
        return { name: names.genres, form: "pl" };
      default:
        return { name: names.results, form: "pl" };
    }
  }
  if (head === "diary") return { name: names.diary, form: "m" };
  if (head === "inbox") {
    switch (second) {
      case "notifications":
        return { name: names.notifications, form: "pl" };
      case "conversations":
        return { name: names.conversations, form: "pl" };
      case "thread":
        return { name: names.thread, form: "f" };
      default:
        // What the dots ask every few minutes: a failure costs a dot, not a word.
        return null;
    }
  }
  if (head === "session" || head === "waveform") return null;
  return { name: names.page, form: "f" };
}

// --- «Подробнее»: what SoundCloud answered ------------------------------------

/** HTTP's own names for the statuses SoundCloud answers with: the same in every language. */
const STATUS: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  415: "Unsupported Media Type",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
  504: "Gateway Timeout",
};

export interface Details {
  /** What SoundCloud answered: a status, or why there was no answer. */
  answer: string;
  /** What the app asked for, and the command that asked. */
  asked: string | null;
  /** The error's own message (and, for a crash, where it happened). */
  message: string;
}

export function detailsOf(error: ApiError, crash = false, stack?: string): Details {
  const words = tr().problems.details;
  let answer: string;
  if (crash) answer = words.crash;
  else if (error.status !== null) {
    const name = STATUS[error.status];
    answer = `${error.status}${name ? ` ${name}` : ""}${error.kind === "bot-filtered" ? ` · ${words.botFilter}` : ""}`;
  } else if (error.kind === "network") answer = words.network;
  else if (error.kind === "client-id") answer = words.clientId;
  else if (error.kind === "decode") answer = words.decode;
  else if (error.kind === "storage") answer = words.storage;
  else answer = "—";
  // Keyed by the Rust command's name; a command with no words of its own is «Запрос».
  const named: Record<string, string> = tr().problems.asked;
  const asked = error.command
    ? `${named[error.command] ?? words.request} (${error.command})`
    : null;
  const where = stack
    ?.split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4)
    .join("\n");
  return { answer, asked, message: where ? `${error.message}\n${where}` : error.message };
}

/** A problem as plain text, for a bug report. */
export function reportOf(title: string, at: number, details: Details): string {
  const words = tr().problems.details;
  return [
    `Cloudify: ${title}`,
    `${words.when}: ${new Date(at).toLocaleString(locale())}`,
    `${words.answer}: ${details.answer}`,
    details.asked ? `${words.asked}: ${details.asked}` : null,
    `${words.reportText}: ${details.message}`,
  ]
    .filter(Boolean)
    .join("\n");
}
