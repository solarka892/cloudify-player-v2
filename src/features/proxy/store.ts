import { create } from "zustand";
import { ApiError } from "@/api/invoke";
import { type ProxyStatus, proxyStatus } from "@/api/proxy";

// «Закрытые по стране треки»: the person's own proxy, used only for a track
// SoundCloud refuses in their region — never for anything else. The address
// (it may hold a password) is Rust's, in the keychain; the window knows only
// where it points. Off until the person gives an address and turns it on.

const KEY = "cloudify.proxy.on";

function savedOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

interface ProxyState {
  /** The switch: try the proxy when a track is refused for its region. */
  on: boolean;
  status: ProxyStatus | null;
  setOn: (on: boolean) => void;
  set: (status: ProxyStatus | null) => void;
  refresh: () => Promise<void>;
}

export const useProxy = create<ProxyState>()((set) => ({
  on: savedOn(),
  status: null,
  setOn: (on) => {
    set({ on });
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      // Storage unavailable: the switch holds for this run.
    }
  },
  set: (status) => set({ status }),
  refresh: async () => {
    try {
      set({ status: await proxyStatus() });
    } catch {
      set({ status: null });
    }
  },
}));

void useProxy.getState().refresh();

/** Whether the proxy may be tried: switched on and an address kept. */
export function proxyReady(): boolean {
  const { on, status } = useProxy.getState();
  return on && status?.configured === true;
}

/**
 * A refusal that can be about the person's region: the track exists, but
 * SoundCloud would not hand its stream here.
 */
export function refusedHere(error: unknown): boolean {
  const kind = ApiError.from(error).kind;
  return kind === "not-available" || kind === "forbidden";
}
