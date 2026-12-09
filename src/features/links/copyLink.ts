import { Link, Share2 } from "lucide-react";
import { isAndroidApp } from "@/api/app";
import { shareLink } from "@/api/links";
import { tr } from "@/i18n";

// «Скопировать ссылку» on a track, a playlist or a person. On Android a link
// is rarely copied for itself: it goes to a chat, so the system's share sheet
// opens instead (and has «Copy» of its own).

/** Copies `url`, or on Android offers it to the share sheet; `said` tells how it went. */
export function copyOrShareLink(url: string, said: { copied: () => void; failed: () => void }) {
  if (isAndroidApp()) {
    shareLink(url).catch(said.failed);
    return;
  }
  navigator.clipboard.writeText(url).then(said.copied, said.failed);
}

/** The button's word: «Поделиться» on Android, else the place's own «Скопировать ссылку». */
export function linkWord(copyWord: string): string {
  return isAndroidApp() ? tr().shell.share : copyWord;
}

/** The button's picture, to match its word: «share» on Android, a link elsewhere. */
export const LinkIcon = isAndroidApp() ? Share2 : Link;
