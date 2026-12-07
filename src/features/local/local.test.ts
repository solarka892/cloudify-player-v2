import { describe, expect, it } from "vitest";
import type { LocalInfo } from "@/api/localFiles";
import type { Track } from "@/api/types";
import { draftOf, isChanged, pictureName, yearOk } from "@/features/local/edit";
import { groupTracks } from "@/features/local/group";
import { withEntryTrack, withTrack } from "@/features/local/store";
import type { QueueEntry } from "@/features/player/store";

const track = (id: number, album: string | null, artist = "") =>
  ({
    id,
    title: `t${id}`,
    description: album,
    user: { username: artist },
  }) as unknown as Track;

const info: LocalInfo = {
  id: 1,
  title: "Вязки",
  artist: "",
  album: "",
  year: "2019",
  genre: "",
  hasCover: true,
  copied: true,
  origin: "/music/Вязки.mp3",
  format: "mp3",
  bytes: 1000,
  tagsWritable: true,
  sound: { start: 0, end: null, fadeIn: 0, fadeOut: 0, gainDb: 0 },
  seconds: 200,
};

describe("own files", () => {
  it("groups by album A→Я, one group for names that differ only in case or ё, nameless last", () => {
    const tracks = [
      track(1, null),
      track(2, "Ёлка"),
      track(3, "альбом"),
      track(4, "елка"),
      track(5, "Альбом"),
    ];
    const groups = groupTracks(tracks, "albums");
    expect(groups.map((g) => [g.name, g.tracks.map((t) => t.id)])).toEqual([
      ["альбом", [3, 5]],
      ["Ёлка", [2, 4]],
      ["", [1]],
    ]);
    expect(groupTracks([track(1, null, "Баста"), track(2, null)], "artists")[0]?.name).toBe(
      "Баста",
    );
  });

  it("puts an edited track in place everywhere, leaving lists without it as they were", () => {
    const list = [track(1, null), track(2, null)];
    const edited = { ...track(2, "Новый"), title: "новое" };
    expect(withTrack(list, edited).map((t) => t.title)).toEqual(["t1", "новое"]);
    const other = [track(3, null)];
    expect(withTrack(other, edited)).toBe(other);
    const entries: QueueEntry[] = [{ key: 7, track: track(2, null), added: false }];
    const patched = withEntryTrack(entries, edited);
    expect(patched[0]?.key).toBe(7);
    expect(patched[0]?.track.title).toBe("новое");
  });

  it("checks the year and knows when nothing changed", () => {
    expect(yearOk("")).toBe(true);
    expect(yearOk(" 2019 ")).toBe(true);
    expect(yearOk("19")).toBe(false);
    expect(yearOk("2019-05")).toBe(false);
    const draft = draftOf(info);
    expect(draft.writeTags).toBe(true);
    expect(isChanged(draft, info)).toBe(false);
    expect(isChanged({ ...draft, title: " Вязки " }, info)).toBe(false);
    expect(isChanged({ ...draft, artist: "Баста" }, info)).toBe(true);
    expect(isChanged({ ...draft, cover: { kind: "remove" } }, info)).toBe(true);
    expect(isChanged({ ...draft, sound: { ...draft.sound, gainDb: -3 } }, info)).toBe(true);
    expect(isChanged({ ...draft, cover: { kind: "data", data: "iVBO" } }, info)).toBe(true);
    expect(pictureName({ kind: "image", path: "C:\\pics\\cover.jpg" })).toBe("cover.jpg");
    expect(pictureName({ kind: "keep" })).toBe(null);
  });
});
