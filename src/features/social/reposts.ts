import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { repostPlaylist, repostTrack, unrepostPlaylist, unrepostTrack } from "@/api/social";
import { useAllReposts } from "@/features/library/queries";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";

// Reposting a track or a playlist from its page. The button answers at once;
// if SoundCloud does not take it (its bot filter can refuse any write), the
// button goes back and «Что не так» says why — it never shows done when it is not.

type Thing = { kind: "track" | "playlist"; id: number; title: string };

export function useRepost(thing: Thing) {
  const client = useQueryClient();
  const reposts = useAllReposts();
  const known = useMemo(
    () => reposts.items.some((item) => item.kind === thing.kind && item.id === thing.id),
    [reposts.items, thing.kind, thing.id],
  );
  // What was pressed here, until the reposts list itself says the same.
  const [pressed, setPressed] = useState<boolean | null>(null);
  const reposted = pressed ?? known;

  const change = useMutation({
    mutationFn: (on: boolean) => {
      if (thing.kind === "track") return on ? repostTrack(thing.id) : unrepostTrack(thing.id);
      return on ? repostPlaylist(thing.id) : unrepostPlaylist(thing.id);
    },
    onMutate: (on) => setPressed(on),
    onSuccess: (_, on) => {
      usePlayer.getState().say(on ? `«${thing.title}» — в твоих репостах` : "Репост убран");
      void client.invalidateQueries({ queryKey: ["library", "reposts"] });
    },
    onError: (error, on) => {
      setPressed(!on);
      actionFailed(
        `repost:${thing.kind}:${thing.id}`,
        actionWords(
          on ? "Репост не получился" : "Репост не убрался",
          on ? `«${thing.title}» не попал в репосты.` : `«${thing.title}» остался в репостах.`,
          error,
        ),
        error,
      );
    },
  });

  return {
    reposted,
    busy: change.isPending,
    toggle: () => change.mutate(!reposted),
  };
}
