import { call } from "@/api/invoke";

/**
 * The clipboard's text when it is one SoundCloud link, else `null`. Rust reads
 * the clipboard and lets nothing else through.
 */
export function clipboardSoundCloudLink(): Promise<string | null> {
  return call<string | null>("clipboard_soundcloud_link");
}
