import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { likePlaylist, unlikePlaylist } from "@/api/social";
import type { Playlist } from "@/api/types";
import { useAllLikedPlaylists } from "@/features/library/queries";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";

/**
 * A heart for someone else's playlist or album. It answers at once; if
 * SoundCloud does not take it, it goes back and «Что не так» says why.
 */
export function usePlaylistLike(playlist: Playlist) {
  const client = useQueryClient();
  const liked = useAllLikedPlaylists();
  const known = useMemo(
    () => liked.items.some((other) => other.id === playlist.id),
    [liked.items, playlist.id],
  );
  const [pressed, setPressed] = useState<boolean | null>(null);
  const on = pressed ?? known;
  const what = playlist.isAlbum ? "Альбом" : "Плейлист";

  const change = useMutation({
    mutationFn: (like: boolean) => (like ? likePlaylist(playlist.id) : unlikePlaylist(playlist.id)),
    onMutate: (like) => setPressed(like),
    onSuccess: (_, like) => {
      usePlayer
        .getState()
        .say(
          like ? `«${playlist.title}» — в твоей библиотеке` : `«${playlist.title}» убран из лайков`,
        );
      void client.invalidateQueries({ queryKey: ["library", "liked-playlists"] });
    },
    onError: (error, like) => {
      setPressed(!like);
      actionFailed(
        `playlist-like:${playlist.id}`,
        actionWords(
          like ? `${what} не лайкнулся` : "Лайк не убрался",
          like
            ? `«${playlist.title}» не попал в библиотеку.`
            : `«${playlist.title}» остался в лайках.`,
          error,
        ),
        error,
      );
    },
  });

  return { liked: on, busy: change.isPending, toggle: () => change.mutate(!on) };
}
