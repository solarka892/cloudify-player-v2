import { afterEach, describe, expect, it } from "vitest";
import type { Notification, Playlist, Track, User } from "@/api/types";
import { said, sentence } from "@/features/inbox/words";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

const fan = { id: 5, username: "lena.wav" } as User;
const track = { id: 1, title: "дуб OAK" } as Track;
const playlist = { id: 2, title: "ночь на 14-е", isAlbum: false } as Playlist;
const album = { id: 3, title: "Этажи", isAlbum: true } as Playlist;

function notification(patch: Partial<Notification>): Notification {
  return {
    id: "n",
    kind: "like",
    createdAt: null,
    user: fan,
    item: { kind: "track", ...track },
    comment: null,
    ...patch,
  };
}

describe("a notification in plain words", () => {
  it("says what was liked, reposted, commented on or posted", () => {
    expect(said(notification({}))).toEqual({
      did: "лайкнул твой трек",
      title: "дуб OAK",
      comment: null,
    });
    expect(said(notification({ item: { kind: "playlist", ...playlist } })).did).toBe(
      "лайкнул твой плейлист",
    );
    expect(said(notification({ kind: "repost" }))).toMatchObject({
      did: "репостнул",
      title: "дуб OAK",
    });
    expect(said(notification({ kind: "follow", item: null }))).toEqual({
      did: "подписался на тебя",
      title: null,
      comment: null,
    });
    expect(said(notification({ kind: "comment", comment: "  мурашки  " }))).toEqual({
      did: "прокомментировал",
      title: "дуб OAK",
      comment: "мурашки",
    });
    expect(said(notification({ kind: "upload" })).did).toBe("выложил новый трек");
    expect(said(notification({ kind: "upload", item: { kind: "playlist", ...album } })).did).toBe(
      "выложил новый альбом",
    );
  });

  it("is honest when SoundCloud did not say what", () => {
    expect(said(notification({ item: null }))).toEqual({
      did: "лайкнул — SoundCloud не сказал что",
      title: null,
      comment: null,
    });
    expect(said(notification({ kind: "repost", item: null })).did).toBe(
      "репостнул — SoundCloud не сказал что",
    );
    expect(said(notification({ kind: "comment", item: null, comment: "ок" }))).toEqual({
      did: "прокомментировал твой трек",
      title: null,
      comment: "ок",
    });
    // An item without a title names nothing either.
    expect(said(notification({ item: { kind: "track", ...track, title: " " } })).title).toBeNull();
  });

  it("reads as one sentence for a label", () => {
    expect(sentence(notification({ kind: "comment", comment: "огонь" }))).toBe(
      "lena.wav прокомментировал «дуб OAK»: огонь",
    );
    expect(sentence(notification({ kind: "follow", item: null, user: null }))).toBe(
      "Кто-то подписался на тебя",
    );
  });
});

describe("a notification in English", () => {
  it("keeps the English word order and quotes", () => {
    useLang.setState({ lang: "en" });
    expect(sentence(notification({}))).toBe("lena.wav liked your track “дуб OAK”");
    expect(sentence(notification({ kind: "comment", comment: "fire" }))).toBe(
      "lena.wav commented on “дуб OAK”: fire",
    );
    expect(sentence(notification({ kind: "upload", item: { kind: "playlist", ...album } }))).toBe(
      "lena.wav posted a new album “Этажи”",
    );
    expect(sentence(notification({ kind: "follow", item: null, user: null }))).toBe(
      "Someone followed you",
    );
    expect(said(notification({ kind: "repost", item: null })).did).toBe(
      "reposted something — SoundCloud didn't say what",
    );
  });
});
