import type { Notification, TrackOrPlaylist } from "@/api/types";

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

/** «трек», «плейлист», «альбом». */
function thing(item: TrackOrPlaylist): string {
  if (item.kind === "track") return "трек";
  return item.isAlbum ? "альбом" : "плейлист";
}

/** Said when SoundCloud's entry names nothing this app can read. */
const UNSAID = "— SoundCloud не сказал что";

export function said(notification: Notification): Said {
  const { item, comment } = notification;
  const title = item?.title.trim() || null;
  const named = item !== null && title !== null;
  switch (notification.kind) {
    case "like":
      return {
        did: item && named ? `лайкнул твой ${thing(item)}` : `лайкнул ${UNSAID}`,
        title,
        comment: null,
      };
    case "repost":
      return { did: named ? "репостнул" : `репостнул ${UNSAID}`, title, comment: null };
    case "follow":
      return { did: "подписался на тебя", title: null, comment: null };
    case "comment":
      return {
        did: named ? "прокомментировал" : "прокомментировал твой трек",
        title,
        comment: comment?.trim() || null,
      };
    case "upload":
      return {
        did: item && named ? `выложил новый ${thing(item)}` : `выложил что-то ${UNSAID}`,
        title,
        comment: null,
      };
  }
}

/** The whole sentence, for a label read aloud: «lena.wav лайкнул твой трек «дуб OAK»». */
export function sentence(notification: Notification): string {
  const { did, title, comment } = said(notification);
  const who = notification.user?.username ?? "Кто-то";
  return `${who} ${did}${title ? ` «${title}»` : ""}${comment ? `: ${comment}` : ""}`;
}
