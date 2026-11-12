import { describe, expect, it } from "vitest";
import { looksLikeLink } from "@/features/command/link";

describe("a pasted SoundCloud link", () => {
  it("is told apart from words", () => {
    for (const link of [
      "https://soundcloud.com/pyrokinesis/vyazki",
      "soundcloud.com/molchat-doma",
      "  https://on.soundcloud.com/AbCd123  ",
      "http://m.soundcloud.com/kate-nv/sets/room-for-the-moon",
      "https://www.soundcloud.com/x/y?si=123&utm_source=clipboard",
    ]) {
      expect(looksLikeLink(link), link).toBe(true);
    }
  });

  it("is not anything that only mentions it", () => {
    for (const text of [
      "soundcloud",
      "soundcloud.com",
      "soundcloud.com/",
      "https://soundcloud.com.evil.net/x",
      "https://evilsoundcloud.com/x",
      "открой soundcloud.com/x",
      "pyrokinesis",
    ]) {
      expect(looksLikeLink(text), text).toBe(false);
    }
  });
});
