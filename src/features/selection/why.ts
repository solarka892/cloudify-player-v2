import { partOf } from "@/features/selection/context";
import type { Fact, Seed } from "@/features/selection/engine";
import { tr } from "@/i18n";

// The «почему» line under the playing track. It only words facts the engine
// worked out (where the track came from, what you did with it); it never adds
// one. The words are in the dictionary (`t.selection.why`), read when the line
// is made.

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** When something happened, as a person says it: «сегодня утром», «вчера», «в субботу», «12 октября». */
export function when(at: number, now: number): string {
  const words = tr().selection.when;
  const then = new Date(at);
  const today = new Date(now);
  const days = Math.round((startOfDay(today) - startOfDay(then)) / 86_400_000);
  if (days <= 0) return words.today[partOf(at)];
  if (days === 1) return words.yesterday[partOf(at)];
  if (days === 2) return words.twoDaysAgo;
  if (days < 7) return words.onWeekday[then.getDay()] ?? "";
  return words.onDate(
    then.getDate(),
    then.getMonth(),
    then.getFullYear() === today.getFullYear() ? null : then.getFullYear(),
  );
}

/** A month ahead, always with its year: «в марте 2027». */
export function monthYear(at: number): string {
  const then = new Date(at);
  return tr().selection.when.inMonth(then.getMonth(), then.getFullYear());
}

/** The month something last happened in: «в августе», «в августе 2025». */
function inMonth(at: number, now: number): string {
  const then = new Date(at);
  return tr().selection.when.inMonth(
    then.getMonth(),
    then.getFullYear() === new Date(now).getFullYear() ? null : then.getFullYear(),
  );
}

function grownFrom(seed: Seed, now: number, related: boolean): string {
  const heardOut = seed.reason === "finished" && seed.at !== null ? when(seed.at, now) : null;
  return tr().selection.why.grownFrom(seed.track.title, seed.reason, related, heardOut);
}

/** Where the track came from, in words; `null` for facts that are not about that. */
function whereFrom(fact: Fact, now: number): string | null {
  const words = tr().selection.why;
  switch (fact.kind) {
    case "more":
      return words.more(fact.track.title);
    case "from":
      return words.from(fact.track.title);
    case "likedNow":
      return words.likedNow(fact.track.title);
    case "station":
      return grownFrom(fact.seed, now, false);
    case "related":
      return grownFrom(fact.seed, now, true);
    case "winter":
      return words.winter(fact.times);
    case "yearAgo":
      return words.yearAgo(fact.times);
    case "history":
      return words.history(fact.at === null ? null : when(fact.at, now));
    case "liked":
      return words.liked;
    default:
      return null;
  }
}

/** What you did with it, in words; `null` for facts about where it came from. */
function whatYouDid(fact: Fact, now: number): string | null {
  const words = tr().selection.why;
  switch (fact.kind) {
    case "finished":
      return words.finished(fact.times, fact.of);
    case "again":
      return words.again(fact.times);
    case "missed":
      return words.missed(inMonth(fact.at, now));
    case "artist":
      return words.artist(fact.name, fact.finished, fact.plays);
    case "stranger":
      return words.stranger;
    case "soundsLike":
      return words.soundsLike(fact.track.title);
    case "sound":
      return words.sound(fact.bpm);
    case "rules":
      return words.rules;
    default:
      return null;
  }
}

/** Which of what-you-did facts says the most: your own track first, then its artist. */
const DID_ORDER: readonly Fact["kind"][] = [
  "missed",
  "again",
  "finished",
  "artist",
  "soundsLike",
  "sound",
  "stranger",
  "rules",
];

/** What you did, said about the track itself: worth more than a plain «из твоих лайков». */
const TELLING: ReadonlySet<Fact["kind"]> = new Set(["missed", "again", "finished", "artist"]);

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * The line's parts, most telling first: where it came from, then what you did
 * with it (or with its artist) — or the other way round when where it came
 * from says little («из твоих лайков») and what you did says more, so a narrow
 * line keeps the part about you. At most two; empty when nothing is known.
 */
export function whyParts(facts: readonly Fact[], now: number): string[] {
  let from: string | null = null;
  let fromFact: Fact | null = null;
  for (const fact of facts) {
    from = whereFrom(fact, now);
    if (from) {
      fromFact = fact;
      break;
    }
  }
  let did: string | null = null;
  let didFact: Fact | null = null;
  for (const kind of DID_ORDER) {
    const fact = facts.find((f) => f.kind === kind);
    if (fact) {
      did = whatYouDid(fact, now);
      didFact = fact;
      break;
    }
  }
  // «Похож на … — ты дослушал его вчера» already says it was heard out.
  const heardOutOnce =
    didFact?.kind === "finished" && didFact.times === didFact.of && didFact.of === 1;
  const fromHeardOut =
    (fromFact?.kind === "station" || fromFact?.kind === "related") &&
    fromFact.seed.reason === "finished";
  if (heardOutOnce && fromHeardOut) did = null;
  const plain =
    fromFact !== null &&
    (fromFact.kind === "liked" || (fromFact.kind === "history" && fromFact.at === null));
  if (from && did && didFact && plain && TELLING.has(didFact.kind)) {
    // An artist's name keeps its own case.
    return [didFact.kind === "artist" ? did : upper(did), lower(from)];
  }
  return [from, did].filter((part): part is string => part !== null);
}

/** The whole line: «Похож на «…» — ты дослушал его вчера · новый для тебя артист». */
export function whyLine(facts: readonly Fact[], now: number): string {
  return whyParts(facts, now).join(" · ");
}
