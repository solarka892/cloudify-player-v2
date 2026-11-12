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
