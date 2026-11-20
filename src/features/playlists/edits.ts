import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addToPlaylist, createPlaylist, deletePlaylist, renamePlaylist } from "@/api/myPlaylists";
import type { Playlist, Track } from "@/api/types";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";
import { tr } from "@/i18n";

// Your own playlists changed from the app. Each says what happened in the
// player's notice line; a refusal (SoundCloud's bot filter can refuse any
// write) goes to «Что не так» with the reason, and nothing pretends it worked.

const say = (text: string) => usePlayer.getState().say(text);

function useRefresh() {
  const client = useQueryClient();
  return (playlistId?: number) => {
    void client.invalidateQueries({ queryKey: ["library", "playlists"] });
    if (playlistId != null) void client.invalidateQueries({ queryKey: ["playlist", playlistId] });
  };
}

/** Makes a playlist (with a track in it, when made for one). */
export function useCreatePlaylist(onMade?: ((playlist: Playlist) => void) | undefined) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { title: string; isPublic: boolean; track?: Track | undefined }) =>
      createPlaylist(input.title, input.isPublic, input.track ? [input.track.id] : []),
    onSuccess: (playlist, input) => {
      refresh();
      const done = tr().playlists.done;
      say(
        input.track ? done.madeWith(playlist.title, input.track.title) : done.made(playlist.title),
      );
      onMade?.(playlist);
    },
    onError: (error, input) => {
      const failed = tr().playlists.failed.create;
      actionFailed(
        "playlist-create",
        actionWords(failed.title, failed.what(input.title.trim()), error),
        error,
      );
    },
  });
}

export function useAddToPlaylist() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { playlist: Playlist; track: Track }) =>
      addToPlaylist(input.playlist.id, input.track.id),
    onSuccess: (added, { playlist, track }) => {
      refresh(playlist.id);
      const done = tr().playlists.done;
      say(
        added ? done.added(track.title, playlist.title) : done.already(track.title, playlist.title),
      );
    },
    onError: (error, { playlist, track }) => {
      const failed = tr().playlists.failed.add;
      actionFailed(
        `playlist-add:${playlist.id}`,
        actionWords(failed.title, failed.what(track.title, playlist.title), error),
        error,
      );
    },
  });
}

export function useRenamePlaylist() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { playlist: Playlist; title: string }) =>
      renamePlaylist(input.playlist.id, input.title),
    onSuccess: (_, { playlist, title }) => {
      refresh(playlist.id);
      say(tr().playlists.done.renamed(title.trim()));
    },
    onError: (error, { playlist }) => {
      const failed = tr().playlists.failed.rename;
      actionFailed(
        `playlist-rename:${playlist.id}`,
        actionWords(failed.title, failed.what(playlist.title), error),
        error,
      );
    },
  });
}

export function useDeletePlaylist(onGone?: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (playlist: Playlist) => deletePlaylist(playlist.id),
    onSuccess: (_, playlist) => {
      refresh(playlist.id);
      say(tr().playlists.done.deleted(playlist.title));
      onGone?.();
    },
    onError: (error, playlist) => {
      const failed = tr().playlists.failed.remove;
      actionFailed(
        `playlist-delete:${playlist.id}`,
        actionWords(failed.title, failed.what(playlist.title), error),
        error,
      );
    },
  });
}
