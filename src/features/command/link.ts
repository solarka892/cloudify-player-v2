import { Link2 } from "lucide-react";
import { useMemo } from "react";
import { openLink } from "@/api/links";
import type { Row } from "@/features/command/find";
import { type Opener, useOpener } from "@/features/library/nav";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";

// A soundcloud.com link pasted into the command line opens right here: a
// track's page, a person's page or a playlist, as if pressed in the app.

const LINK = /^(?:https?:\/\/)?(?:(?:www|m|on)\.)?soundcloud\.com\/\S+$/i;

/** Whether what was typed is a SoundCloud link (and nothing else). */
export function looksLikeLink(text: string): boolean {
  return LINK.test(text.trim());
}

async function open(link: string, opener: Opener) {
  const say = usePlayer.getState().say;
  say("Открываю ссылку…");
  try {
    const found = await openLink(link);
    say(null);
    if (found.kind === "track") opener.track(found);
    else if (found.kind === "user") opener.artist(found);
    else opener.playlist(found);
  } catch (error) {
    say(null);
    actionFailed(
      "open-link",
      actionWords("Ссылка не открылась", "SoundCloud не открыл эту ссылку.", error),
      error,
    );
  }
}

/** The one row for a pasted link: «Открыть ссылку». `null` for anything else. */
export function useLinkRow(text: string): Row | null {
  const opener = useOpener();
  return useMemo(() => {
    const link = text.trim();
    if (!looksLikeLink(link)) return null;
    return {
      id: "open-link",
      kind: "online",
      title: "Открыть ссылку",
      line: link,
      icon: Link2,
      net: "Без сети ссылку не открыть: что за ней, знает SoundCloud",
      run: () => void open(link, opener),
    };
  }, [text, opener]);
}
