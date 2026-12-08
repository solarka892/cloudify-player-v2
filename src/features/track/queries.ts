import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { relatedTracks } from "@/api/player";
import {
  track as fetchTrack,
  trackComments,
  trackInPlaylists,
  trackLikers,
  trackReposters,
} from "@/api/tracks";
import type { Track } from "@/api/types";

// What a track's own page asks SoundCloud for. The track opened from a list
// shows at once; the fresh copy (description, counts) replaces it when it comes.

const SHELF = 24;
const COMMENTS_PAGE = 50;

export function useTrackDetails(known: Track) {
  return useQuery({
    queryKey: ["track", known.id],
    queryFn: () => fetchTrack(known.id),
    placeholderData: known,
    staleTime: 60_000,
  });
}

/** Comments, newest first, a page at a time. */
export function useTrackComments(trackId: number) {
  return useInfiniteQuery({
    queryKey: ["track", trackId, "comments"],
    queryFn: ({ pageParam }) =>
      trackComments(
        trackId,
        pageParam ? { cursor: pageParam, limit: COMMENTS_PAGE } : { limit: COMMENTS_PAGE },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
  });
}

export function useTrackLikers(trackId: number) {
  return useQuery({
    queryKey: ["track", trackId, "likers"],
    queryFn: () => trackLikers(trackId, { limit: SHELF }),
  });
}

export function useTrackReposters(trackId: number) {
  return useQuery({
    queryKey: ["track", trackId, "reposters"],
    queryFn: () => trackReposters(trackId, { limit: SHELF }),
  });
}

export function useTrackPlaylists(trackId: number) {
  return useQuery({
    queryKey: ["track", trackId, "playlists"],
    queryFn: () => trackInPlaylists(trackId, { limit: SHELF }),
  });
}

/** Tracks like this one, as SoundCloud's own autoplay would pick them. */
export function useRelated(trackId: number) {
  return useQuery({
    queryKey: ["track", trackId, "related"],
    queryFn: () => relatedTracks(trackId),
  });
}
