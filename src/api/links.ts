import { call } from "@/api/invoke";
import type { Resource } from "@/api/types";

/**
 * What a soundcloud.com (or on.soundcloud.com) link points at: a track, a
 * person or a playlist. A link that is not SoundCloud's is refused before
 * anything is sent.
 */
export function openLink(link: string): Promise<Resource> {
  return call<Resource>("open_link", { link });
}

/** Opens a soundcloud.com page in the default browser; anything else is refused. */
export function openInBrowser(url: string): Promise<void> {
  return call<void>("open_in_browser", { url });
}

/** Android's share sheet for a soundcloud.com page; anything else is refused. Only on Android. */
export function shareLink(url: string): Promise<void> {
  return call<void>("share_link", { url });
}
