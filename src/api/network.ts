import { listen } from "@tauri-apps/api/event";
import { isTauri } from "@/api/app";

// Twin of src-tauri/src/network_watch.rs.

const EVENT = "network-changed";

/**
 * Calls `then` when the way to the internet changed under the app (a VPN on
 * or off, another Wi-Fi, a proxy set); Rust has already opened new
 * connections by then. Returns what stops listening. Nothing in a plain
 * browser tab.
 */
export function onNetworkChange(then: () => void): () => void {
  if (!isTauri()) return () => {};
  const stop = listen(EVENT, () => then());
  return () => void stop.then((unlisten) => unlisten());
}
