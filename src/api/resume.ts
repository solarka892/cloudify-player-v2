import { call } from "@/api/invoke";

// Where the player stopped, kept by Rust in the app's data folder for the next
// run (the same folder for every window of the app, the built one too). Rust
// keeps the two parts as they are given; their shape is the player's
// (`features/player/resume.ts`), and it checks them when it reads them back.

/** The queue (written when it changes) or the place in it (written often). */
export type ResumePart = "queue" | "place";

/** Both parts as they were kept: `null` for one that is missing or is not JSON. Twin of `Kept`. */
export interface KeptResume {
  queue: unknown;
  place: unknown;
}

export function resumeRead(): Promise<KeptResume> {
  return call<KeptResume>("resume_read");
}

/** Keeps one part whole, in place of what it held. */
export function resumeKeep(part: ResumePart, save: object): Promise<void> {
  return call<void>("resume_keep", { part, save });
}

/** Forgets both parts. */
export function resumeForget(): Promise<void> {
  return call<void>("resume_forget");
}
