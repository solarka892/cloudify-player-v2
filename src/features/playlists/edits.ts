import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { isLocal } from "@/api/localFiles";
import { addToPlaylist, createPlaylist, deletePlaylist, renamePlaylist } from "@/api/myPlaylists";
import type { Playlist, Track } from "@/api/types";
import { wholePlaylist } from "@/features/library/queries";
import { usePlayer } from "@/features/player/store";
import { usePlaylistFiles } from "@/features/playlists/ownFiles";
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

/**
 * Puts an own file at the end of your playlist: kept on this computer, after
 * the playlist's last SoundCloud track as it stands now. `false`: there already.
 */
async function addOwnFile(client: QueryClient, playlist: Playlist, track: Track) {
  const full = await client.fetchQuery(wholePlaylist(playlist));
  const last = full.tracks?.at(-1)?.id ?? null;
  return usePlaylistFiles.getState().add(playlist.id, track.id, last);
}

/** Makes a playlist (with a track in it, when made for one). */
export function useCreatePlaylist(onMade?: ((playlist: Playlist) => void) | undefined) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (input: { title: string; isPublic: boolean; track?: Track | undefined }) => {
      // An own file never goes to SoundCloud: the playlist is made empty, the file kept here.
      const own = input.track && isLocal(input.track) ? input.track : null;
      const made = await createPlaylist(
        input.title,
        input.isPublic,
        input.track && !own ? [input.track.id] : [],
      );
      if (own) usePlaylistFiles.getState().add(made.id, own.id, null);
      return made;
    },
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
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { playlist: Playlist; track: Track }) =>
      isLocal(input.track)
        ? addOwnFile(client, input.playlist, input.track)
        : addToPlaylist(input.playlist.id, input.track.id),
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
