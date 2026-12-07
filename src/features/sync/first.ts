import { isTauri } from "@/api/app";
import { syncRun } from "@/api/sync";
import { applySettings, snapshot } from "@/features/sync/keys";

// Before the main window draws anything: the settings another computer
// changed are put in the window's storage first, so every part of the app
// reads them at start. Nothing that reads a setting may be imported here —
// each part reads its own the moment it is loaded.

/** At most this long is waited for the folder; the full sync after start does the rest. */
const FIRST_MS = 1_500;

/** The window started before the settings came: they are in storage, and show after a reload. */
let late = false;

export async function syncSettingsFirst(): Promise<void> {
  if (!isTauri()) return;
  let started = false;
  const pulled = syncRun({ settings: snapshot(), settingsOnly: true })
    .then((result) => {
      if (result.busy) return;
      // Applied even when late: the folder already counts them as taken here.
      if (applySettings(result.settings) > 0 && started) late = true;
    })
    .catch(() => {
      // The full sync after start says what went wrong.
    });
  await Promise.race([pulled, new Promise((done) => setTimeout(done, FIRST_MS))]);
  started = true;
}

/** Whether settings came after the window started (once: the answer is taken). */
export function takeLateSettings(): boolean {
  const was = late;
  late = false;
  return was;
}
