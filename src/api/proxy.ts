import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/proxy.rs.

/** What the window may know about the proxy: never its user name or password. */
export interface ProxyStatus {
  configured: boolean;
  /** `scheme://host:port`. */
  shown: string | null;
}

export const proxyStatus = () => call<ProxyStatus>("proxy_status");

/** Keeps the address in the keychain; an empty one forgets it. */
export const proxySave = (address: string) => call<ProxyStatus>("proxy_save", { address });

/** Resolves when SoundCloud answers through the proxy. */
export const proxyTest = () => call<void>("proxy_test");
