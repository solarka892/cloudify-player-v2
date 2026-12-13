import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@/api/app";
import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/sync.rs (and the shapes in src-tauri/src/cloud_sync/mod.rs).

/**
 * A cloud Cloudify knows the folder of. Mirrors `cloudsync::CloudKind`, plus
 * `google-drive-api`: Google Drive without its app, on a computer, by
 * Cloudify's own mirror (on a phone that one is plain `google-drive`).
 */
export type CloudKind =
  | "icloud"
  | "google-drive"
  | "google-drive-api"
  | "dropbox"
  | "onedrive"
  | "box"
  | "yandex-disk";

/** Google Drive without its app: the person's own OAuth client, and their yes. */
export interface DriveAccount {
  hasClient: boolean;
  signedIn: boolean;
}

/** One cloud's folder on this computer; `path` is `null` when its app is not here. */
export interface CloudPlace {
  kind: CloudKind;
  name: string;
  path: string | null;
}

/** Another computer that syncs through the same folder. */
export interface SyncDevice {
  id: string;
  name: string;
  syncedAt: number;
}

export interface SyncStatus {
  /** The cloud's folder this computer syncs through; `null`: not connected. */
  folder: string | null;
  cloud: CloudKind | null;
  /** The folder is there (a signed-out cloud leaves it missing). */
  reachable: boolean;
  deviceId: string;
  deviceName: string;
  lastSyncAt: number | null;
  others: SyncDevice[];
}

/** A Later item as the window keeps it (the Later store checks the shape of what comes back). */
export type SyncLaterItem = unknown;

export interface SyncInput {
  /** The settings in the window's storage, as stored. */
  settings?: Record<string, string>;
  later?: { account: number; items: SyncLaterItem[] };
  /** Only the settings (before the window draws). */
  settingsOnly?: boolean;
}

export type SyncPart = "folder" | "settings" | "later" | "files" | "diary";

export interface SyncProblem {
  part: SyncPart;
  message: string;
}

export interface SyncResult {
  /** Another sync was going on: nothing was done. */
  busy: boolean;
  /** Settings to change in the window's storage; `value: null` takes one away. */
  settings: { key: string; value: string | null }[];
  /** The whole Later list when another computer changed it; `null`: keep it. */
  later: SyncLaterItem[] | null;
  filesChanged: number;
  /** Own files whose cloud is still bringing them down. */
  filesWaiting: number;
  diaryChanged: number;
  problems: SyncProblem[];
  status: SyncStatus;
}

export interface SyncProgress {
  part: SyncPart;
  done: number;
  total: number;
}

export function syncClouds(): Promise<CloudPlace[]> {
  return call<CloudPlace[]>("sync_clouds");
}

export function syncStatus(): Promise<SyncStatus> {
  return call<SyncStatus>("sync_status");
}

export function syncConnect(folder: string, cloud: CloudKind | null): Promise<SyncStatus> {
  return call<SyncStatus>("sync_connect", { folder, cloud });
}

export function syncDisconnect(): Promise<SyncStatus> {
  return call<SyncStatus>("sync_disconnect");
}

export function syncRun(input: SyncInput): Promise<SyncResult> {
  return call<SyncResult>("sync_run", { input });
}

export function driveAccount(): Promise<DriveAccount> {
  return call<DriveAccount>("drive_account");
}

/** Keeps the person's own OAuth client (ID and secret) in the system's keychain. */
export function driveSetClient(id: string, secret: string): Promise<DriveAccount> {
  return call<DriveAccount>("drive_set_client", { id, secret });
}

/** Forgets the client and the yes; syncing through Drive without its app stops. */
export function driveForget(): Promise<SyncStatus> {
  return call<SyncStatus>("drive_forget");
}

export function syncRevealFolder(): Promise<void> {
  return call<void>("sync_reveal_folder");
}

/** Hears how far a sync is; returns the way to stop listening. */
export function onSyncProgress(listener: (progress: SyncProgress) => void): () => void {
  if (!isTauri()) return () => {};
  const stop = listen<SyncProgress>("sync-progress", (event) => listener(event.payload));
  return () => {
    void stop.then((unlisten) => unlisten());
  };
}
