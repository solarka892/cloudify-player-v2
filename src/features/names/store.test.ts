import { afterEach, describe, expect, it } from "vitest";
import type { Track, User } from "@/api/types";
import { shownName, uploaderName } from "@/features/names/store";
import { useLang } from "@/i18n/lang";

afterEach(() => useLang.setState({ lang: "ru" }));

const user = (urn: string, username: string) => ({ urn, username }) as User;
const OWN = "local:artist";

describe("who uploaded a track, as shown", () => {
  it("is the uploader's own name", () => {
    expect(uploaderName(user("soundcloud:users:1", "Баста"))).toBe("Баста");
    expect(uploaderName(null)).toBe("");
  });

  it("names an own file without an artist tag in the chosen language, stored before or since", () => {
    expect(uploaderName(user(OWN, ""))).toBe("Свой файл");
    expect(uploaderName(user(OWN, "Свой файл"))).toBe("Свой файл");
    useLang.setState({ lang: "en" });
    expect(uploaderName(user(OWN, ""))).toBe("My file");
    expect(uploaderName(user(OWN, "Свой файл"))).toBe("My file");
    // A tagged own file keeps its artist.
    expect(uploaderName(user(OWN, "Баста"))).toBe("Баста");
  });

  it("is what the window shows under an own file's title", () => {
    useLang.setState({ lang: "en" });
    const own = { id: 1_000_000_000_000_007, title: "Вязки", user: user(OWN, "") } as Track;
    expect(shownName(own)).toMatchObject({ title: "Вязки", artist: "My file", fixed: false });
  });
});
