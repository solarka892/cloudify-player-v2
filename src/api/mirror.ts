import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/mirror.rs.

export interface Mirrored {
  key: string;
  value: unknown;
  /** Milliseconds since 1970, UTC. */
  savedAt: number;
}

/** What was kept under these keys, with when; keys never kept are left out. */
export function readMirror(keys: string[]): Promise<Mirrored[]> {
  return call<Mirrored[]>("mirror_read", { keys });
}

/** Keeps one list as it is now. */
export function keepMirror(key: string, value: unknown): Promise<void> {
  return call<void>("mirror_keep", { key, value });
}

/** Forgets the whole mirror. */
export function forgetMirror(): Promise<number> {
  return call<number>("mirror_forget");
}
