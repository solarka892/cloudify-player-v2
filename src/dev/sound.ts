// Development only: how tracks «sound», made up from their ids so every
// track always gets the same answer, after a short wait as if measured.

import type { EarDownload, EarStatus, KnownSound } from "@/api/sound";

const known = new Map<number, KnownSound>();

// «Слух» in a browser tab: a pretend download of the model, about four seconds
// long. `?ear=off` is a build without hearing (a phone, an Intel Mac);
// `?ear=fail` makes the download break off halfway.
const EAR_BYTES = 34_301_667;
const earParam = () => new URLSearchParams(location.search).get("ear");
const ear: { present: boolean; download: EarDownload; timer: number | null } = {
  present: false,
  download: { state: "idle" },
  timer: null,
};
const earListeners = new Set<(download: EarDownload) => void>();

function earSay(download: EarDownload) {
  ear.download = download;
  for (const listener of earListeners) listener(download);
}

function earStatus(): EarStatus {
  const built = earParam() !== "off";
  return {
    built,
    ready: built && ear.present,
    model: ear.present ? "clap-htsat-unfused.q8" : null,
    prints: ear.present ? known.size : 0,
    waiting: 0,
    problem: built ? (ear.present ? null : "no model file") : "this build cannot hear",
    present: ear.present,
    download: ear.download,
    bytes: EAR_BYTES,
    licence: "Apache-2.0",
    source: "huggingface.co",
  };
}

function earStart() {
  if (ear.download.state === "downloading" || ear.present) return;
  let received = 0;
  earSay({ state: "downloading", received, total: EAR_BYTES });
  ear.timer = window.setInterval(() => {
    received = Math.min(EAR_BYTES, received + EAR_BYTES / 40);
    if (earParam() === "fail" && received > EAR_BYTES / 2) {
      earStop();
      earSay({ state: "failed", reason: "the download broke off: connection reset" });
    } else if (received >= EAR_BYTES) {
      earStop();
      ear.present = true;
      earSay({ state: "idle" });
    } else {
      earSay({ state: "downloading", received, total: EAR_BYTES });
    }
  }, 100);
}

function earStop() {
  if (ear.timer !== null) window.clearInterval(ear.timer);
  ear.timer = null;
}

/** The stand-in's `ear-download` event; returns the way to stop hearing it. */
export function onDevEarDownload(then: (download: EarDownload) => void): () => void {
  earListeners.add(then);
  return () => earListeners.delete(then);
}

function madeUp(trackId: number): KnownSound {
  const seed = (n: number) =>
    (((Math.sin(trackId * 12.9898 + n * 78.233) * 43_758.5453) % 1) + 1) % 1;
  return {
    trackId,
    whole: false,
    profile: {
      lufs: -16 + seed(1) * 9,
      peakDb: -1.5 + seed(2) * 1.4,
      bpm: seed(3) > 0.2 ? Math.round(80 + seed(4) * 90) : null,
      bpmConfidence: seed(5),
      energy: seed(6),
      brightness: seed(7),
      seconds: 30,
    },
  };
}

/** The sound commands' answers; `undefined` for any other command. */
export async function answerSound(
  command: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (command) {
    case "sound_profile": {
      const id = Number(args.trackId);
      const found = known.get(id) ?? madeUp(id);
      if (!known.has(id)) await new Promise((resolve) => setTimeout(resolve, 600));
      known.set(id, found);
      return found;
    }
    case "sound_profiles_known":
      return ((args.trackIds as number[]) ?? []).flatMap((id) => {
        const found = known.get(id);
        return found ? [found] : [];
      });
    case "lyrics": {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const id = Number(args.trackId);
      if (id % 4 === 0) return null;
      const seconds = Number(args.seconds) || 200;
      // Made-up lines, not any song's words; English ones for the English library (`?songs=en`).
      const english = new URLSearchParams(location.search).get("songs") === "en";
      const words = english
        ? [
            "City lights in the rain",
            "Walking slow, you and me",
            "Nothing left to explain",
            "",
            "Here's the chorus again",
            "Let it play like this",
          ]
        : [
            "Где-то в городе ночь",
            "Фонари за окном",
            "Мы идём не спеша",
            "И молчим об одном",
            "",
            "Припев звучит опять",
            "Пусть играет вот так",
          ];
      const synced = Array.from({ length: Math.floor(seconds / 6) }, (_, i) => {
        const at = 8 + i * 5.5;
        const mm = String(Math.floor(at / 60)).padStart(2, "0");
        const ss = (at % 60).toFixed(2).padStart(5, "0");
        return `[${mm}:${ss}] ${words[i % words.length]}`;
      }).join("\n");
      return {
        synced: id % 3 === 0 ? null : synced,
        plain: words.join("\n"),
        instrumental: false,
        artist: String(args.artist),
        title: String(args.title),
        duration: seconds,
      };
    }
    case "lyrics_forget":
      return 0;
    // Hearing: a pretend model (see above); nothing is ever alike or a twin.
    case "ear_status":
      return earStatus();
    case "ear_download":
      if (earParam() === "off") throw new Error("this build cannot hear");
      earStart();
      return earStatus();
    case "ear_download_cancel":
      if (ear.download.state === "downloading") {
        earStop();
        earSay({ state: "idle" });
      }
      return null;
    case "ear_remove":
      earStop();
      ear.present = false;
      if (ear.download.state !== "idle") earSay({ state: "idle" });
      return earStatus();
    case "sound_alike":
      return { kept: 0, left: 0, tracks: [] };
    case "sound_twins":
      return [];
    case "sound_forget": {
      const count = known.size;
      known.clear();
      return count;
    }
    default:
      return undefined;
  }
}

const mirrored = new Map<string, { value: unknown; savedAt: number }>();

/** The mirror's commands, kept in memory in a browser tab; `undefined` for any other. */
export function answerMirror(command: string, args: Record<string, unknown>): unknown {
  switch (command) {
    case "mirror_read":
      return ((args.keys as string[]) ?? []).flatMap((key) => {
        const kept = mirrored.get(key);
        return kept ? [{ key, value: kept.value, savedAt: kept.savedAt }] : [];
      });
    case "mirror_keep":
      mirrored.set(String(args.key), { value: args.value, savedAt: Date.now() });
      return null;
    case "mirror_forget": {
      const count = mirrored.size;
      mirrored.clear();
      return count;
    }
    default:
      return undefined;
  }
}

/** Own files have no stand-in: a browser tab cannot read the disk. `undefined` for other commands. */
export function answerLocal(command: string): unknown {
  switch (command) {
    case "local_files":
      return [];
    case "add_local_files":
      return { added: [], already: 0, unreadable: [], copied: 0, copyBytes: 0, uncopied: 0 };
    case "remove_local_files":
      return 0;
    case "local_files_summary":
      return { count: 0, copies: 0, copyBytes: 0 };
    case "local_sounds":
      return [];
    default:
      return undefined;
  }
}

/** «Хранилище» in a browser tab: made-up figures of the right shape. */
export function answerStorage(command: string): unknown {
  if (command === "storage_summary") {
    return {
      downloads: { count: 0, bytes: 0 },
      ownFiles: 0,
      ownCopies: { count: 0, bytes: 0 },
      sounds: known.size,
      lyricsAsked: 3,
      lyricsFound: 2,
      mirror: { count: mirrored.size, bytes: 0 },
      diaryPlays: 181,
      totalBytes: 12_345_678,
      folder: "~/Library/Application Support/io.github.solarka892.cloudify",
    };
  }
  if (command === "reveal_data_folder") return null;
  return undefined;
}
