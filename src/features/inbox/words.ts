import type { Notification, TrackOrPlaylist } from "@/api/types";
import { tr } from "@/i18n";
import type { Thing } from "@/i18n/inbox";

// What a notification says happened, in plain words. The row sets the parts
// apart: who (a link to them), what they did, what it was about, what they wrote.

/** A notification as a sentence in parts. */
export interface Said {
  /** What they did: «лайкнул твой трек», «подписался на тебя». */
  did: string;
  /** What it was about, quoted after what they did; `null` when there is nothing to name. */
  title: string | null;
  /** What they wrote, for a comment. */
  comment: string | null;
}

/** A track, a playlist or an album. */
export function thingOf(item: TrackOrPlaylist): Thing {
  if (item.kind === "track") return "track";
  return item.isAlbum ? "album" : "playlist";
}

export function said(notification: Notification): Said {
  const words = tr().inbox.said;
  const { item, comment } = notification;
  const title = item?.title.trim() || null;
  const named = item !== null && title !== null;
  switch (notification.kind) {
    case "like":
      // Said without a thing when SoundCloud's entry names nothing this app can read.
      return { did: words.liked(item && named ? thingOf(item) : null), title, comment: null };
    case "repost":
      return { did: words.reposted(named), title, comment: null };
    case "follow":
      return { did: words.followed, title: null, comment: null };
    case "comment":
      return { did: words.commented(named), title, comment: comment?.trim() || null };
    case "upload":
      return { did: words.posted(item && named ? thingOf(item) : null), title, comment: null };
  }
}

/** The whole sentence, for a label read aloud: «lena.wav лайкнул твой трек «дуб OAK»». */
export function sentence(notification: Notification): string {
  const { did, title, comment } = said(notification);
  const words = tr().inbox;
  return words.sentence(notification.user?.username ?? words.someone, did, title, comment);
}
