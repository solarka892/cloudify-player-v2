import { Link2 } from "lucide-react";
import { useMemo } from "react";
import { openLink } from "@/api/links";
import type { Row } from "@/features/command/find";
import { type Opener, useOpener } from "@/features/library/nav";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr, useT } from "@/i18n";

// A soundcloud.com link pasted into the command line opens right here: a
// track's page, a person's page or a playlist, as if pressed in the app.

const LINK = /^(?:https?:\/\/)?(?:(?:www|m|on)\.)?soundcloud\.com\/\S+$/i;

/** Whether what was typed is a SoundCloud link (and nothing else). */
export function looksLikeLink(text: string): boolean {
  return LINK.test(text.trim());
}

/** Opens a soundcloud.com link here: its track, person or playlist. */
export async function openSoundCloudLink(link: string, opener: Opener) {
  const say = usePlayer.getState().say;
  say(tr().command.link.opening);
  try {
    const found = await openLink(link);
    say(null);
    if (found.kind === "track") opener.track(found);
    else if (found.kind === "user") opener.artist(found);
    else opener.playlist(found);
  } catch (error) {
    say(null);
    const words = tr().command.link;
    actionFailed("open-link", actionWords(words.failed, words.failedWhy, error), error);
  }
}

/** The one row for a pasted link: «Открыть ссылку». `null` for anything else. */
export function useLinkRow(text: string): Row | null {
  const t = useT();
  const opener = useOpener();
  return useMemo(() => {
    const link = text.trim();
    if (!looksLikeLink(link)) return null;
    return {
      id: "open-link",
      kind: "online",
      title: t.command.link.open,
      line: link,
      icon: Link2,
      net: t.command.offline.link,
      run: () => void openSoundCloudLink(link, opener),
    };
  }, [text, opener, t]);
}
