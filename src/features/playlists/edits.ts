import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addToPlaylist, createPlaylist, deletePlaylist, renamePlaylist } from "@/api/myPlaylists";
import type { Playlist, Track } from "@/api/types";
import { usePlayer } from "@/features/player/store";
import { actionFailed } from "@/features/problems/watch";
import { actionWords } from "@/features/problems/words";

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
      say(
        input.track
          ? `Плейлист «${playlist.title}» готов, «${input.track.title}» в нём`
          : `Плейлист «${playlist.title}» готов`,
      );
      onMade?.(playlist);
    },
    onError: (error, input) =>
      actionFailed(
        "playlist-create",
        actionWords("Плейлист не создался", `«${input.title.trim()}» не появился.`, error),
        error,
      ),
  });
}

export function useAddToPlaylist() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { playlist: Playlist; track: Track }) =>
      addToPlaylist(input.playlist.id, input.track.id),
    onSuccess: (added, { playlist, track }) => {
      refresh(playlist.id);
      say(
        added
          ? `«${track.title}» — в «${playlist.title}»`
          : `«${track.title}» уже есть в «${playlist.title}»`,
      );
    },
    onError: (error, { playlist, track }) =>
      actionFailed(
        `playlist-add:${playlist.id}`,
        actionWords("Трек не добавился", `«${track.title}» не попал в «${playlist.title}».`, error),
        error,
      ),
  });
}

export function useRenamePlaylist() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: { playlist: Playlist; title: string }) =>
      renamePlaylist(input.playlist.id, input.title),
    onSuccess: (_, { playlist, title }) => {
      refresh(playlist.id);
      say(`Теперь он называется «${title.trim()}»`);
    },
    onError: (error, { playlist }) =>
      actionFailed(
        `playlist-rename:${playlist.id}`,
        actionWords("Название не поменялось", `«${playlist.title}» остался как был.`, error),
        error,
      ),
  });
}

export function useDeletePlaylist(onGone?: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (playlist: Playlist) => deletePlaylist(playlist.id),
    onSuccess: (_, playlist) => {
      refresh(playlist.id);
      say(`«${playlist.title}» удалён`);
      onGone?.();
    },
    onError: (error, playlist) =>
      actionFailed(
        `playlist-delete:${playlist.id}`,
        actionWords("Плейлист не удалился", `«${playlist.title}» остался на месте.`, error),
        error,
      ),
  });
}
