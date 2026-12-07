import { create } from "zustand";
import { type AiName, aiNames, type NameAsk } from "@/api/ai";
import { isLocal } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { aiReady, ensureAi, useAi } from "@/features/ai/store";
import type { CleanName } from "@/features/names/clean";

// «Настоящие имена» with a model's help. The rules (`names/clean.ts`) read
// «Artist - Title» well, but some titles do not yield to rules. When the
// person allowed it, the model is asked about every upload whose name the
// rules change or doubt (no dash, an uploader that looks like a re-upload
// channel, a title split some other way, an artist taken from before a
// dash), in batches, once per upload: only the title as uploaded and the
// uploader's name go out. Its guess beats the rules' when it is sure enough,
// is never shown over «как загружено», and shows like any real name, so
// «как загружено» takes it back the same way.

/** Below this the guess is kept but not shown. */
export const TRUST = 0.75;
const BATCH = 20;
const WAIT_MS = 1500;
/** Doubtful uploads remembered for when the model gets allowed later. */
const REMEMBERED = 2000;

/** Uploaders that are channels collecting other people's music, not artists. */
const CHANNEL =
  /(?<![\p{L}\p{N}])(music|musik|muzik|songs?|tracks?|hits?|vibes?|lyrics|audio|records|channel|radio|playlists?|mix(es)?|remix(es)?|uploads?|archive|best|top|official|fan|lover|музык\p{L}*|музон|треки|хиты|песни|канал)(?![\p{L}\p{N}])|\d{3,}/iu;
/** Other ways a title names its artist: «Artist «Title»», «Artist: Title», «Title by Artist», «Artist / Title». */
const OTHER_SPLIT = /[«"“].+[»"”]|^[^:]{2,40}:\s|\sby\s|\s[/|]\s|\sот\s/iu;

/**
 * Whether the rules may have it wrong: they found no artist in the title and
 * the uploader looks like a channel, or the title is split in a way the
 * rules do not read.
 */
export function doubtful(title: string, uploader: string, clean: CleanName): boolean {
  const foundArtist = clean.artist !== uploader;
  if (foundArtist) return false;
  return CHANNEL.test(uploader) || OTHER_SPLIT.test(title);
}

/**
 * Whether the model is worth asking: the rules are unsure, or they changed the
 * name (an artist taken from the title may be a part number or a year, a
 * cleaned title may have lost something that belonged). An upload by the
 * artist themself that the rules leave alone has nothing to check.
 */
export function worthAsking(title: string, uploader: string, clean: CleanName): boolean {
  return clean.changed || clean.artist !== uploader || doubtful(title, uploader, clean);
}

const askedOf = (title: string, uploader: string) => `${title}\u001f${uploader}`;

interface Known extends AiName {
  /** What it was asked with: a renamed upload's guess no longer counts. */
  asked: string;
}

interface AiNamesState {
  names: ReadonlyMap<number, Known>;
  add: (guesses: readonly AiName[], asks: readonly NameAsk[]) => void;
  clear: () => void;
}

export const useAiNames = create<AiNamesState>()((set, get) => ({
  names: new Map(),
  add: (guesses, asks) => {
    const asked = new Map(asks.map((ask) => [ask.trackId, askedOf(ask.title, ask.uploader)]));
    const names = new Map(get().names);
    for (const guess of guesses) {
      const was = asked.get(guess.trackId);
      if (was) names.set(guess.trackId, { ...guess, asked: was });
    }
    set({ names });
  },
  clear: () => set({ names: new Map() }),
}));

/** The model's name for an upload, when it is sure enough and still about this title. */
export function trusted(
  known: Known | undefined,
  title: string,
  uploader: string,
): { artist: string; title: string } | null {
  if (!known || known.confidence < TRUST) return null;
  if (known.asked !== askedOf(title, uploader)) return null;
  return { artist: known.artist, title: known.title };
}

/** The same, read from the store as it is now. */
export function aiNameFor(
  trackId: number,
  title: string,
  uploader: string,
): { artist: string; title: string } | null {
  return trusted(useAiNames.getState().names.get(trackId), title, uploader);
}

// --- asking ----------------------------------------------------------------------------

const doubts = new Map<number, NameAsk>();
const pending = new Set<number>();
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

/**
 * The names store tells this about every name the rules made (once per
 * upload): one worth asking about is asked soon, if the model may be asked.
 * Never waits for anything and never asks during playback's own work.
 */
export function noticeName(track: Track, uploader: string, clean: CleanName) {
  if (isLocal(track) || doubts.has(track.id)) return;
  if (!worthAsking(track.title, uploader, clean)) return;
  if (doubts.size >= REMEMBERED) {
    const oldest = doubts.keys().next().value;
    if (oldest !== undefined) doubts.delete(oldest);
  }
  doubts.set(track.id, { trackId: track.id, title: track.title, uploader });
  pending.add(track.id);
  schedule();
}

function schedule() {
  if (timer !== null || pending.size === 0) return;
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, WAIT_MS);
}

async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    const view = await ensureAi();
    if (!aiReady(view, "names")) return;
    while (pending.size > 0) {
      const ids = [...pending].slice(0, BATCH);
      for (const id of ids) pending.delete(id);
      const asks = ids.flatMap((id) => doubts.get(id) ?? []);
      if (asks.length === 0) continue;
      const answer = await aiNames(asks).catch(() => null);
      if (!answer) break;
      if (answer.status === "fallback") {
        // Not allowed, over the cap, unreachable: the rules keep the names; ask another time.
        for (const ask of asks) pending.add(ask.trackId);
        break;
      }
      useAiNames.getState().add(answer.value, asks);
    }
  } finally {
    flushing = false;
  }
}

// When the setup changes to allow names, the doubts seen so far are asked about.
useAi.subscribe((now, before) => {
  if (aiReady(now.view, "names") && !aiReady(before.view, "names")) {
    for (const id of doubts.keys()) pending.add(id);
    schedule();
  }
});
