import type { CoverEdit, LocalEdit, LocalInfo, LocalSound } from "@/api/localFiles";
import { sameCut } from "@/features/sound/cut";

/** The edit panel's fields as typed, before «Сохранить»; the sound always goes with them. */
export type Draft = LocalEdit & { sound: LocalSound };

/** The panel's fields as the file is shown now; edits go into the copy's tags only where they can. */
export function draftOf(info: LocalInfo): Draft {
  return {
    title: info.title,
    artist: info.artist,
    album: info.album,
    year: info.year,
    genre: info.genre,
    cover: { kind: "keep" },
    writeTags: info.tagsWritable,
    sound: info.sound,
  };
}

/** A year is left empty or written as four digits. */
export function yearOk(year: string): boolean {
  const trimmed = year.trim();
  return trimmed === "" || /^\d{4}$/.test(trimmed);
}

const FIELDS = ["title", "artist", "album", "year", "genre"] as const;

/** Whether «Сохранить» would change anything. */
export function isChanged(draft: Draft, info: LocalInfo): boolean {
  return (
    draft.cover.kind !== "keep" ||
    !sameCut(draft.sound, info.sound) ||
    FIELDS.some((field) => draft[field].trim() !== info[field].trim())
  );
}

/** The file name of a picture chosen as the cover, to say what will be used. */
export function pictureName(cover: CoverEdit): string | null {
  if (cover.kind !== "image") return null;
  return cover.path.split(/[\\/]/).at(-1) ?? cover.path;
}
