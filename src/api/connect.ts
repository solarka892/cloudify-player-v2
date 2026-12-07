import { call } from "@/api/invoke";

// Twins of src-tauri/src/commands/connect.rs.

/** What the window may know about Last.fm: never the key, the secret or the session. */
export interface LastfmStatus {
  hasKeys: boolean;
  connected: boolean;
  user: string | null;
  /** The person was sent to last.fm and has not said «allowed» yet. */
  waiting: boolean;
  /** Plays waiting to be sent. */
  queued: number;
}

/** What is playing, as Last.fm wants it. */
export interface Heard {
  artist: string;
  title: string;
  album: string | null;
  seconds: number;
}

export const lastfmStatus = () => call<LastfmStatus>("lastfm_status");

/** Keeps the person's own API key and secret in the keychain. */
export const lastfmSaveKeys = (key: string, secret: string) =>
  call<LastfmStatus>("lastfm_save_keys", { key, secret });

/** Opens last.fm in the browser, where the person allows the app. */
export const lastfmBegin = () => call<LastfmStatus>("lastfm_begin");

/** After the person has allowed it: signs in. */
export const lastfmFinish = () => call<LastfmStatus>("lastfm_finish");

/** Forgets the keys and the sign-in. */
export const lastfmDisconnect = () => call<LastfmStatus>("lastfm_disconnect");

export const lastfmNowPlaying = (heard: Heard) => call<void>("lastfm_now_playing", { heard });

/** Writes a play into the history; `startedAt` is Unix seconds. */
export const lastfmScrobble = (heard: Heard, startedAt: number) =>
  call<void>("lastfm_scrobble", { heard, startedAt });

/** Shows the track on Discord; resolves to whether Discord could be reached. */
export const discordSet = (args: {
  appId: string;
  title: string;
  artist: string;
  cover: string | null;
  start: number;
  end: number;
}) => call<boolean>("discord_set", args);

export const discordClear = () => call<void>("discord_clear");
