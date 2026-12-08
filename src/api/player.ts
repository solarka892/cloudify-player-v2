import { convertFileSrc } from "@tauri-apps/api/core";
import { call } from "@/api/invoke";
import type { Stream, Track, Waveform } from "@/api/types";

/** Something playable for a track, as the signed-in user. Resolve right before playing. */
export function stream(trackId: number): Promise<Stream> {
  return call<Stream>("stream", { trackId });
}

/**
 * A track's stream as one whole file the app keeps for a while (HLS joined
 * in Rust), played through the app's protocol; a progressive file comes back
 * as the CDN's own. For WebKit, whose Web Audio hears exact silence from HLS.
 * `viaProxy`: through the person's own proxy, always as a whole file — only
 * after the normal way was refused for the track's region.
 */
export async function streamFile(trackId: number, viaProxy = false): Promise<Stream> {
  const answer = await call<{ local: boolean; stream: Stream }>("stream_file", {
    trackId,
    viaProxy,
  });
  return answer.local
    ? { ...answer.stream, url: convertFileSrc(answer.stream.url, "cloudify") }
    : answer.stream;
}

/** The loudness outline behind `track.waveformUrl`. */
export function waveform(url: string): Promise<Waveform> {
  return call<Waveform>("waveform", { url });
}

/** SoundCloud's radio from a track: about fifty tracks like it. */
export function trackStation(trackId: number): Promise<Track[]> {
  return call<Track[]>("track_station", { trackId });
}

/** SoundCloud's radio from an artist: their tracks and music like them. */
export function artistStation(userId: number): Promise<Track[]> {
  return call<Track[]>("artist_station", { userId });
}

/** Tracks like one track (what SoundCloud's autoplay plays): up to fifty. */
export function relatedTracks(trackId: number): Promise<Track[]> {
  return call<Track[]>("related_tracks", { trackId });
}
