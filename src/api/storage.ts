import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/storage.rs.

export interface StorageSummary {
  downloads: { count: number; bytes: number };
  ownFiles: number;
  /** The own files the app keeps a copy of, and the room they take. */
  ownCopies: { count: number; bytes: number };
  sounds: number;
  lyricsAsked: number;
  lyricsFound: number;
  mirror: { count: number; bytes: number };
  /** `null` when the diary cannot be read. */
  diaryPlays: number | null;
  /** The whole data folder. */
  totalBytes: number;
  folder: string;
}

export function storageSummary(): Promise<StorageSummary> {
  return call<StorageSummary>("storage_summary");
}

export function revealDataFolder(): Promise<void> {
  return call<void>("reveal_data_folder");
}
