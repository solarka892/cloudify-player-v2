// Development only: «Синхронизация» in a plain browser tab. A few clouds as a
// Mac would show them, and connecting only remembers the folder for this tab.

import type { CloudPlace, SyncResult, SyncStatus } from "@/api/sync";

const CLOUDS: CloudPlace[] = [
  {
    kind: "icloud",
    name: "iCloud Drive",
    path: "/Users/dev/Library/Mobile Documents/com~apple~CloudDocs",
  },
  {
    kind: "google-drive",
    name: "Google Drive · dev@gmail.com",
    path: "/Users/dev/Library/CloudStorage/GoogleDrive-dev@gmail.com/My Drive",
  },
  { kind: "dropbox", name: "Dropbox", path: null },
  { kind: "onedrive", name: "OneDrive", path: null },
  { kind: "box", name: "Box", path: null },
  { kind: "yandex-disk", name: "Яндекс Диск", path: null },
  {
    kind: "google-drive-api",
    name: "Google Drive",
    path: "/Users/dev/Library/Application Support/cloudify/sync/drive",
  },
];

let drive = { hasClient: false, signedIn: false };

let status: SyncStatus = {
  folder: null,
  cloud: null,
  reachable: false,
  deviceId: "dev",
  deviceName: "Dev-MacBook",
  lastSyncAt: null,
  others: [],
};

export function answerSync(command: string, args?: Record<string, unknown>): unknown {
  switch (command) {
    case "sync_clouds":
      return CLOUDS;
    case "sync_status":
      return status;
    case "sync_connect": {
      const folder = String(args?.folder ?? "");
      if (args?.cloud === "google-drive-api") drive = { ...drive, signedIn: true };
      status = {
        ...status,
        folder,
        cloud: CLOUDS.find((one) => one.path === folder)?.kind ?? null,
        reachable: true,
        others: [{ id: "other", name: "Windows-PC", syncedAt: Date.now() - 3_600_000 }],
      };
      return status;
    }
    case "drive_account":
      return drive;
    case "drive_set_client":
      drive = { hasClient: true, signedIn: false };
      return drive;
    case "drive_forget":
      drive = { hasClient: false, signedIn: false };
      if (status.cloud === "google-drive-api") {
        status = { ...status, folder: null, cloud: null, reachable: false, others: [] };
      }
      return status;
    case "sync_disconnect":
      status = { ...status, folder: null, cloud: null, reachable: false, others: [] };
      return status;
    case "sync_run": {
      if (status.folder) status = { ...status, lastSyncAt: Date.now() };
      const result: SyncResult = {
        busy: false,
        settings: [],
        later: null,
        filesChanged: 0,
        filesWaiting: 0,
        diaryChanged: 0,
        problems: [],
        status,
      };
      return result;
    }
    case "sync_reveal_folder":
      return null;
    default:
      return undefined;
  }
}
