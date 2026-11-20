import { afterEach, describe, expect, it } from "vitest";
import type { Track } from "@/api/types";
import { aheadFrom, from, fromTitle } from "@/features/player/source";
import { usePlayer } from "@/features/player/store";
import { wordsIn } from "@/i18n";
import { useLang } from "@/i18n/lang";

// The player speaks the chosen language: where a queue came from is made when
// drawn, and a notice in the language it was said in.

function track(id: number): Track {
  return {
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `t${id}`,
    permalinkUrl: null,
    artworkUrl: null,
    durationMs: 200_000,
    fullDurationMs: 200_000,
    user: null,
    genre: null,
    tags: [],
    description: null,
    createdAt: null,
    playbackCount: null,
    likesCount: null,
    repostsCount: null,
    commentCount: null,
    waveformUrl: null,
    access: {
      policy: "allow",
      monetization: "not-applicable",
      goPlus: false,
      preview: false,
      playable: true,
    },
    downloadable: false,
    license: null,
    labelName: null,
    purchaseUrl: null,
    purchaseTitle: null,
    private: false,
  };
}

const player = () => usePlayer.getState();

afterEach(() => {
  player().stop();
  useLang.setState({ lang: "ru" });
});

describe("where the queue came from", () => {
  it("is named in the words it is drawn with", () => {
    const night = { kind: "playlist", title: "Ночь", id: 7 } as const;
    expect(from(wordsIn("ru"), night)).toBe("из «Ночь»");
    expect(from(wordsIn("en"), night)).toBe("from “Ночь”");
    expect(fromTitle(wordsIn("ru"), { kind: "likes" })).toBe("Из лайков");
    expect(fromTitle(wordsIn("en"), { kind: "likes" })).toBe("From your likes");
    expect(aheadFrom(wordsIn("ru"), { kind: "station", title: "Кино" })).toBe(
      "Дальше по радио · Кино",
    );
    expect(aheadFrom(wordsIn("en"), null)).toBe("Up next");
    expect(from(wordsIn("en"), { kind: "history" })).toBe("");
  });
});

describe("the player's notice", () => {
  it("is said in the language chosen at that moment", () => {
    player().playQueue([track(1), track(2), track(3), track(4)], 0, { kind: "likes" });
    player().remove(player().queue[1]?.key ?? -1);
    expect(player().notice).toBe("Убрал «t2»");
    expect(player().noticeAction?.label).toBe("Вернуть");

    useLang.setState({ lang: "en" });
    player().clearAhead();
    expect(player().notice).toBe("Queue cleared: removed 2 tracks");
    expect(player().noticeAction?.label).toBe("Undo");
    player().setRepeat("one");
    expect(player().notice).toBe("Repeat track: this track over and over");
  });

  it("names whose order came back", () => {
    useLang.setState({ lang: "en" });
    player().playQueue([track(1), track(2), track(3)], 0, { kind: "likes" });
    player().toggleShuffle();
    expect(player().notice).toBe("Shuffled everything that hasn't played yet: 2 tracks");
    player().toggleShuffle();
    expect(player().notice).toBe("Restored the order of your likes");
  });
});
