import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { isSystemPlaylist, systemPlaylist } from "@/api/home";
import {
  myAlbums,
  myFollowings,
  myLikedPlaylists,
  myLikes,
  myPlaylists,
  myReposts,
  playHistory,
  playlist,
} from "@/api/library";
import { artistTopTracks } from "@/api/people";
import type { LikedPlaylist, LikedTrack, Page, PlayedTrack, Playlist, Repost } from "@/api/types";
import { useUnliked, withoutUnliked } from "@/features/library/unliked";
import { useWholeList, type WholeList } from "@/features/library/useWholeList";
import { useLocalLikes } from "@/features/local/likes";
import { useLocalFiles } from "@/features/local/queries";

// The signed-in user's library, cached by TanStack Query. Keys are shared, so
// the home sections and the selection read the same requests.

/**
 * The latest 200 likes: enough for the home list and for the selection to
 * shuffle. A like being taken off is left out, as in every list of likes.
 */
export function useLikes() {
  const unliked = useUnliked((s) => s.ids);
  const select = useCallback(
    (page: Page<LikedTrack>) =>
      unliked.size === 0 ? page : { ...page, items: withoutUnliked(page.items, unliked) },
    [unliked],
  );
  return useQuery({
    queryKey: ["library", "likes"],
    queryFn: () => myLikes({ limit: 200 }),
    select,
  });
}

export function useHistory() {
  return useQuery({ queryKey: ["library", "history"], queryFn: () => playHistory({ limit: 50 }) });
}

export function usePlaylists() {
  return useQuery({
    queryKey: ["library", "playlists"],
    queryFn: () => myPlaylists({ limit: 24 }),
  });
}

// The whole library, every page of it: what the Library tab shows, filters and shuffles.

const same = <T>(item: T): T => item;
const likedPlaylist = (item: LikedPlaylist) => item.playlist;
const repostedItem = (item: Repost) => item.item;

/**
 * Every like, latest first. Loads in the background from the moment the app
 * opens; a like being taken off is left out until SoundCloud has answered.
 */
export function useAllLikes(): WholeList<LikedTrack> {
  const list = useWholeList(["library", "likes", "all"], myLikes, same<LikedTrack>);
  const unliked = useUnliked((s) => s.ids);
  const items = useMemo(() => withoutUnliked(list.items, unliked), [list.items, unliked]);
  return items === list.items ? list : { ...list, items };
}

/**
 * Every like with the liked own files among them, latest like first: what
 * «Лайки» shows and shuffles. SoundCloud never hears of an own file's heart,
 * so its like is kept here (`useLocalLikes`) and slotted in by its time; one
 * kept before times were kept goes by when the file was added. Everything that
 * acts on SoundCloud's likes (cleanup, stations, the selection) keeps
 * `useAllLikes`.
 */
export function useLikesWithOwn(): WholeList<LikedTrack> {
  const likes = useAllLikes();
  const files = useLocalFiles().data;
  const ids = useLocalLikes((s) => s.ids);
  const at = useLocalLikes((s) => s.at);
  const items = useMemo(() => {
    const own: LikedTrack[] = (files ?? [])
      .filter((track) => ids.has(track.id))
      .map((track) => ({ likedAt: at[track.id] ?? track.createdAt, track }))
      .sort((x, y) => (y.likedAt ?? "").localeCompare(x.likedAt ?? ""));
    return own.length === 0 ? likes.items : mergeByLikedAt(likes.items, own);
  }, [likes.items, files, ids, at]);
  return items === likes.items ? likes : { ...likes, items };
}

/** Both lists, latest like first; a like with no time goes last. Stable for equal times. */
export function mergeByLikedAt(a: readonly LikedTrack[], b: readonly LikedTrack[]): LikedTrack[] {
  const time = (like: LikedTrack) => (like.likedAt ? Date.parse(like.likedAt) || 0 : 0);
  const out: LikedTrack[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const x = a[i];
    const y = b[j];
    if (x && (!y || time(x) >= time(y))) {
      out.push(x);
      i++;
    } else if (y) {
      out.push(y);
      j++;
    }
  }
  return out;
}

export function useAllPlaylists(enabled = true) {
  return useWholeList(["library", "playlists", "all"], myPlaylists, same, { enabled });
}

export function useAllAlbums(enabled = true) {
  return useWholeList(["library", "albums", "all"], myAlbums, same, { enabled });
}

/** Liked playlists and albums together; `isAlbum` tells them apart. */
export function useAllLikedPlaylists(enabled = true) {
  return useWholeList(["library", "liked-playlists", "all"], myLikedPlaylists, likedPlaylist, {
    enabled,
  });
}

export function useAllReposts(enabled = true) {
  return useWholeList(["library", "reposts", "all"], myReposts, repostedItem, { enabled });
}

export function useAllFollowings(enabled = true) {
  return useWholeList(["library", "followings", "all"], myFollowings, same, { enabled });
}

/** The last thousand plays, each track once, at its latest play. */
export function useRecentPlays(enabled = true) {
  const list = useWholeList(["library", "history", "all"], playHistory, same<PlayedTrack>, {
    enabled,
    maxPages: 5,
  });
  const items = useMemo(() => {
    const seen = new Set<number>();
    return list.items.filter((play) => {
      if (seen.has(play.track.id)) return false;
      seen.add(play.track.id);
      return true;
    });
  }, [list.items]);
  return { ...list, items };
}

/**
 * Where one playlist is held whole: by its id, or by URN for one of
 * SoundCloud's own, which has none. Opening it and playing it share the answer.
 */
export function wholePlaylist(item: Playlist): {
  queryKey: readonly unknown[];
  queryFn: () => Promise<Playlist>;
} {
  return isSystemPlaylist(item)
    ? { queryKey: ["system-playlist", item.urn], queryFn: () => systemPlaylist(item.urn) }
    : { queryKey: ["playlist", item.id], queryFn: () => playlist(item.id) };
}

/** One playlist or album with every track. */
export function usePlaylist(item: Playlist) {
  return useQuery(wholePlaylist(item));
}

/** An artist's fifty most played tracks. */
export function useTopTracks(userId: number) {
  return useQuery({
    queryKey: ["artist", userId, "top"],
    queryFn: () => artistTopTracks(userId, { limit: 50 }),
  });
}
