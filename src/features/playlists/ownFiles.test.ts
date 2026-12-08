import { describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { anchorsOf, saneMap, withOwnFiles } from "@/features/playlists/ownFiles";

const LOCAL = 1_000_000_000_000_000;
const sc = (id: number) => ({ id, urn: `soundcloud:tracks:${id}` }) as Track;
const own = (n: number) => ({ id: LOCAL + n, urn: `local:${n}` }) as Track;
const ids = (list: Track[]) => list.map((t) => t.id);

describe("withOwnFiles", () => {
  const tracks = [sc(1), sc(2), sc(3)];
  const files = [own(1), own(2)];

  it("puts a file right after its anchor, or first when it has none", () => {
    const out = withOwnFiles(
      tracks,
      [
        { trackId: LOCAL + 1, after: 2 },
        { trackId: LOCAL + 2, after: null },
      ],
      files,
    );
    expect(ids(out)).toEqual([LOCAL + 2, 1, 2, LOCAL + 1, 3]);
  });

  it("moves a file to the end when its anchor left the playlist", () => {
    const out = withOwnFiles(tracks, [{ trackId: LOCAL + 1, after: 99 }], files);
    expect(ids(out)).toEqual([1, 2, 3, LOCAL + 1]);
  });

  it("leaves out a file that is not on this computer any more", () => {
    expect(ids(withOwnFiles(tracks, [{ trackId: LOCAL + 7, after: 1 }], files))).toEqual([1, 2, 3]);
  });
});

describe("anchorsOf", () => {
  it("anchors each file to the SoundCloud track before it", () => {
    expect(anchorsOf([own(1), sc(1), own(2), own(3), sc(2)])).toEqual([
      { trackId: LOCAL + 1, after: null },
      { trackId: LOCAL + 2, after: 1 },
      { trackId: LOCAL + 3, after: 1 },
    ]);
  });
});

describe("saneMap", () => {
  it("drops junk", () => {
    expect(saneMap({ "5": [{ trackId: 1, after: null }, { trackId: "x" }], a: [] })).toEqual({
      5: [{ trackId: 1, after: null }],
    });
    expect(saneMap(null)).toEqual({});
  });
});
