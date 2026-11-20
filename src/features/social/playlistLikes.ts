import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { likePlaylist, unlikePlaylist } from "@/api/social";
import type { Playlist } from "@/api/types";
import { useAllLikedPlaylists } from "@/features/library/queries";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr } from "@/i18n";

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

  const change = useMutation({
    mutationFn: (like: boolean) => (like ? likePlaylist(playlist.id) : unlikePlaylist(playlist.id)),
    onMutate: (like) => setPressed(like),
    onSuccess: (_, like) => {
      const words = like ? tr().social.playlistLike : tr().social.playlistUnlike;
      usePlayer.getState().say(words.done(playlist.title));
      void client.invalidateQueries({ queryKey: ["library", "liked-playlists"] });
    },
    onError: (error, like) => {
      setPressed(!like);
      const words = tr().social;
      actionFailed(
        `playlist-like:${playlist.id}`,
        like
          ? actionWords(
              words.playlistLike.failed(playlist.isAlbum),
              words.playlistLike.what(playlist.title),
              error,
            )
          : actionWords(
              words.playlistUnlike.failed,
              words.playlistUnlike.what(playlist.title),
              error,
            ),
        error,
      );
    },
  });

  return { liked: on, busy: change.isPending, toggle: () => change.mutate(!on) };
}
