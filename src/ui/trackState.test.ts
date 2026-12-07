import { afterEach, describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { useLang } from "@/i18n/lang";
import { stateBadge } from "@/ui/trackState";

afterEach(() => useLang.setState({ lang: "ru" }));

const track = (access: Partial<Track["access"]>) =>
  ({
    access: {
      policy: "allow",
      monetization: "not-applicable",
      goPlus: false,
      preview: false,
      playable: true,
      ...access,
    },
  }) as Track;

describe("the badge on a track that does not play in full", () => {
  it("tells a region's closing from a label's protection from anything else", () => {
    expect(stateBadge(track({ policy: "block", playable: false }))).toBe("не в твоём регионе");
    expect(stateBadge(track({ playable: false, encrypted: true }))).toBe("защищён лейблом");
    expect(stateBadge(track({ playable: false }))).toBe("не играет здесь");
    expect(stateBadge(track({ preview: true }))).toBe("Go+ · 30 с");
    expect(stateBadge(track({}))).toBeNull();
  });

  it("says it in the chosen language", () => {
    useLang.setState({ lang: "en" });
    expect(stateBadge(track({ playable: false, encrypted: true }))).toBe("protected by the label");
  });
});
