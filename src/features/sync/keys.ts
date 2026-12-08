// Which of the window's stored settings go to the other computers. Each part
// of the app keeps its own key in localStorage; these are the ones that are a
// setting rather than this computer's own state. Left out on purpose: the
// volume and repeat (each computer its own), where the mini player stood,
// recent searches and commands, what was read in the inbox, the Later list
// (synced as a list of its own), and anything of the development stand-ins.

/** Settings synced by their exact key. */
export const SYNCED_KEYS: readonly string[] = [
  "cloudify.theme",
  "cloudify.lang",
  "cloudify.dockIcon",
  "cloudify.prefs",
  "cloudify.full",
  "cloudify.sound",
  "cloudify.speed",
  "cloudify.names",
  "cloudify.sort",
  "cloudify.linkTrap",
  "cloudify.local.copy",
  "cloudify.selection.settings",
  "cloudify.selection.context",
  "cloudify.selection.skipped",
];

/** Settings synced by what their key looks like (one per account). */
const SYNCED_PATTERNS: readonly RegExp[] = [/^cloudify\.cleanup\.\d+\.kept$/];

export function isSyncedKey(key: string): boolean {
  return SYNCED_KEYS.includes(key) || SYNCED_PATTERNS.some((pattern) => pattern.test(key));
}

/** The part of `localStorage` this needs; it can be missing or refuse. */
export interface KeyStore {
  readonly length: number;
  key: (index: number) => string | null;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function store(): KeyStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Every synced setting as stored now. */
export function snapshot(from: KeyStore | null = store()): Record<string, string> {
  const out: Record<string, string> = {};
  if (!from) return out;
  try {
    for (let i = 0; i < from.length; i++) {
      const key = from.key(i);
      if (key === null || !isSyncedKey(key)) continue;
      const value = from.getItem(key);
      if (value !== null) out[key] = value;
    }
  } catch {
    // Storage refused: nothing to hand over this time.
  }
  return out;
}

/** Writes settings that came from another computer; returns how many changed here. */
export function applySettings(
  changes: readonly { key: string; value: string | null }[],
  to: KeyStore | null = store(),
): number {
  if (!to) return 0;
  let changed = 0;
  for (const { key, value } of changes) {
    if (!isSyncedKey(key)) continue;
    try {
      if (value === null) {
        if (to.getItem(key) === null) continue;
        to.removeItem(key);
      } else {
        if (to.getItem(key) === value) continue;
        to.setItem(key, value);
      }
      changed += 1;
    } catch {
      // No room: it comes again next time.
    }
  }
  return changed;
}
