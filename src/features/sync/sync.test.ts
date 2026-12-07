import { describe, expect, it } from "vitest";
import { applySettings, isSyncedKey, type KeyStore, snapshot } from "@/features/sync/keys";

/** A storage of plain strings, as localStorage is. */
function fakeStore(start: Record<string, string>): KeyStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(start));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe("synced settings", () => {
  it("are the app's settings, not this computer's own state", () => {
    expect(isSyncedKey("cloudify.theme")).toBe(true);
    expect(isSyncedKey("cloudify.sound")).toBe(true);
    expect(isSyncedKey("cloudify.cleanup.42.kept")).toBe(true);
    expect(isSyncedKey("cloudify.volume")).toBe(false);
    expect(isSyncedKey("cloudify.mini.place")).toBe(false);
    expect(isSyncedKey("cloudify.later.42")).toBe(false);
    expect(isSyncedKey("cloudify.dev.fail")).toBe(false);
  });

  it("are handed over as stored, and nothing else is", () => {
    const store = fakeStore({
      "cloudify.theme": "light",
      "cloudify.volume": "0.4",
      "cloudify.sound": '{"eq":1}',
    });
    expect(snapshot(store)).toEqual({ "cloudify.theme": "light", "cloudify.sound": '{"eq":1}' });
  });

  it("come back written, taken away or left when unchanged", () => {
    const store = fakeStore({ "cloudify.theme": "dark", "cloudify.speed": "1.25" });
    const changed = applySettings(
      [
        { key: "cloudify.theme", value: "light" },
        { key: "cloudify.speed", value: null },
        { key: "cloudify.lang", value: null },
        { key: "cloudify.volume", value: "1" },
      ],
      store,
    );
    expect(changed).toBe(2);
    expect(Object.fromEntries(store.data)).toEqual({ "cloudify.theme": "light" });
  });
});
