import { afterEach, describe, expect, it } from "vitest";
import type { AiView } from "@/api/ai";
import type { Track } from "@/api/types";
import { askOf, FRESH_PLAYS, freshCandidates } from "@/features/ai/describe";
import { doubtful, TRUST, trusted, useAiNames, worthAsking } from "@/features/ai/names";
import { resetSelection, steerBy } from "@/features/ai/steer";
import { aiReady } from "@/features/ai/store";
import { balanceFor, intentParts, ruleIntent, usable } from "@/features/ai/words";
import { wishIn, wordsRows } from "@/features/ai/wordsRow";
import { cleanName } from "@/features/names/clean";
import { useMoment } from "@/features/selection/context";
import { DEFAULT_NOVELTY, NOVELTY_STEPS } from "@/features/selection/engine";
import { endOfDay, hiddenNow, useHidden } from "@/features/selection/hidden";
import { useSelectionSettings } from "@/features/selection/settings";
import { tr } from "@/i18n";

const track = (id: number, patch: Partial<Track> = {}): Track =>
  ({
    id,
    urn: `soundcloud:tracks:${id}`,
    title: `Track ${id}`,
    user: { id: 1, urn: "soundcloud:users:1", username: "someone" },
    genre: null,
    tags: [],
    description: null,
    playbackCount: 10,
    ...patch,
  }) as Track;

describe("«Подборка по словам» by rules", () => {
  it("reads a rainy, sad wish as darker and calmer", () => {
    const intent = ruleIntent("что-то грустное под дождь");
    expect(intent.understood).toBe(true);
    expect(intent.dark).toBeGreaterThan(0.5);
    expect(intent.hard).toBe(0);
    expect(intent.activity).toBeNull();
    expect(intent.newness).toBeNull();
  });

  it("finds what you are doing, never guessing one", () => {
    expect(ruleIntent("бодрое для бега").activity).toBe("running");
    expect(ruleIntent("бодрое для бега").hard).toBeGreaterThan(0);
    expect(ruleIntent("спокойное для чтения").activity).toBe("reading");
    expect(ruleIntent("music to fall asleep to, very calm").activity).toBe("sleep");
    expect(ruleIntent("грустное").activity).toBeNull();
  });

  it("matches the start of a word only and says when it understood nothing", () => {
    // «снова» holds «нов» but is not «новое».
    expect(ruleIntent("снова").understood).toBe(false);
    expect(ruleIntent("что-нибудь новое").newness).toBeGreaterThan(0);
    expect(ruleIntent("любимое").newness).toBeLessThan(0);
    expect(ruleIntent("asdf qwerty").understood).toBe(false);
  });

  it("leans harder on «очень» and stays within −1 … +1", () => {
    expect(ruleIntent("грустное").dark).toBe(0.6);
    const intent = ruleIntent("очень грустное мрачное тёмное осеннее под дождь");
    expect(intent.dark).toBe(0.9);
    expect(ruleIntent("very very sad and happy, calm and hard").dark).toBe(0);
  });

  it("drops a model's answer that is out of range or not understood", () => {
    const fine = { hard: 0.2, dark: -0.4, activity: null, newness: null, understood: true };
    expect(usable(fine)).toBe(true);
    expect(usable({ ...fine, dark: 4 })).toBe(false);
    expect(usable({ ...fine, newness: Number.NaN })).toBe(false);
    expect(usable({ ...fine, understood: false })).toBe(false);
  });

  it("says a reading in the desk's own words", () => {
    const parts = intentParts(
      { hard: -0.6, dark: 0.9, activity: "reading", newness: 0.7, understood: true },
      tr(),
    );
    expect(parts).toEqual(["намного темнее", "спокойнее", "чтение", "больше нового"]);
  });

  it("maps newness onto the balance's stops", () => {
    expect(balanceFor(-1)).toBe(0);
    expect(balanceFor(0)).toBe(NOVELTY_STEPS / 2);
    expect(balanceFor(1)).toBe(NOVELTY_STEPS);
  });
});

describe("applying a reading", () => {
  afterEach(() => {
    useMoment.setState({ activity: null, hard: null, dark: null });
    useSelectionSettings.getState().reset();
    useHidden.getState().set([]);
  });

  it("moves the selection's own controls, and waits while it gathers", async () => {
    const change = await steerBy(
      { hard: -0.5, dark: 0.7, activity: "reading", newness: 1, understood: true },
      tr(),
    );
    // Nothing gathered yet in a test: the controls are set all the same.
    expect(change.playing).toBe(false);
    const moment = useMoment.getState();
    expect(moment.hard?.value).toBe(-0.5);
    expect(moment.dark?.value).toBe(0.7);
    expect(moment.activity).toBe("reading");
    expect(useSelectionSettings.getState().settings.novelty).toBe(NOVELTY_STEPS);
  });

  it("turns sources and leaves out a genre for today, and «Вернуть» puts it all back", async () => {
    useMoment.getState().setHard(0.4);
    const change = await steerBy(
      {
        hard: 0,
        dark: 0,
        activity: null,
        newness: null,
        sources: { likes: "less", stations: "off" },
        hideGenre: "Phonk",
        understood: true,
      },
      tr(),
    );
    const { sources } = useSelectionSettings.getState().settings;
    expect(sources.likes).toEqual({ on: true, weight: 0.5 });
    expect(sources.stations.on).toBe(false);
    expect(hiddenNow().genres.has("phonk")).toBe(true);
    // Only the knobs it named moved: the mood slider set before stays.
    expect(useMoment.getState().hard?.value).toBe(0.4);
    expect(change.parts).toEqual([
      "Лайки: реже",
      "Станции: выключены",
      "без жанра «phonk» сегодня",
    ]);
    change.undo?.();
    expect(useSelectionSettings.getState().settings.sources.likes.weight).toBe(1);
    expect(useSelectionSettings.getState().settings.sources.stations.on).toBe(true);
    expect(hiddenNow().genres.size).toBe(0);
  });

  it("asks before a reset instead of doing it", async () => {
    useSelectionSettings.getState().setNovelty(9);
    const change = await steerBy(
      { hard: 0, dark: 0, activity: null, newness: null, reset: true, understood: true },
      tr(),
    );
    expect(change.askReset).toBe(true);
    expect(useSelectionSettings.getState().settings.novelty).toBe(9);
    const undo = resetSelection();
    expect(useSelectionSettings.getState().settings.novelty).toBe(DEFAULT_NOVELTY);
    undo();
    expect(useSelectionSettings.getState().settings.novelty).toBe(9);
  });
});

describe("steering by rules", () => {
  it("hears the plain presses, and a name to start from", () => {
    expect(ruleIntent("больше такого").more).toBe(true);
    expect(ruleIntent("это не то").less).toBe(true);
    expect(ruleIntent("без этого артиста на сегодня").hideArtist).toBe("playing");
    expect(ruleIntent("сбрось волну, я настрою её заново").reset).toBe(true);
    expect(ruleIntent("давай похожее на Sunny Day").like).toBe("Sunny Day");
    // The name is not a mood.
    expect(ruleIntent("давай похожее на Sunny Day").dark).toBe(0);
    expect(ruleIntent("похожее на это").like).toBe("playing");
    expect(ruleIntent("что-то грустное").more).toBeUndefined();
  });
});

describe("what the selection leaves out for today", () => {
  afterEach(() => useHidden.getState().set([]));

  it("is gone by itself the next day", () => {
    const now = new Date(2026, 11, 9, 23, 30).getTime();
    const until = endOfDay(now);
    expect(new Date(until).getDate()).toBe(10);
    useHidden.getState().hide({ kind: "artist", id: 7, name: "a7", until });
    expect(hiddenNow(now).artists.has(7)).toBe(true);
    expect(hiddenNow(until + 1).artists.has(7)).toBe(false);
  });
});

describe("the command line's «Подборка: …»", () => {
  it("hears a wish only when asked for one", () => {
    expect(wishIn("подборка: что-то грустное")).toBe("что-то грустное");
    expect(wishIn("mix: calm")).toBe("calm");
    expect(wishIn("что-то грустное под дождь")).toBe("что-то грустное под дождь");
    expect(wishIn("дождь")).toBeNull();
    expect(wishIn("подборка")).toBeNull();
  });

  it("offers a row the rules can read, and none they can't without a model", () => {
    const rows = wordsRows("подборка: грустное", tr());
    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe("Подборка: «грустное»");
    expect(rows[0]?.line).toBe("темнее");
    expect(wordsRows("подборка: фывапр", tr())).toEqual([]);
  });
});

describe("real names with a model", () => {
  afterEach(() => useAiNames.getState().clear());

  it("asks only about names the rules are unsure of", () => {
    const sure = cleanName("Bаста - Вязки (ПРЕМЬЕРА)", "music lover 2019");
    expect(doubtful("Bаста - Вязки (ПРЕМЬЕРА)", "music lover 2019", sure)).toBe(false);
    const channel = cleanName("Вязки", "music lover 2019");
    expect(doubtful("Вязки", "music lover 2019", channel)).toBe(true);
    const russianChannel = cleanName("Вязки", "Лучшая Музыка");
    expect(doubtful("Вязки", "Лучшая Музыка", russianChannel)).toBe(true);
    const quoted = cleanName("Баста «Вязки»", "someone");
    expect(doubtful("Баста «Вязки»", "someone", quoted)).toBe(true);
    const artist = cleanName("Вязки", "Баста");
    expect(doubtful("Вязки", "Баста", artist)).toBe(false);
  });

  it("asks about every name the rules change, and leaves an artist's own upload alone", () => {
    const ask = (title: string, uploader: string) =>
      worthAsking(title, uploader, cleanName(title, uploader));
    // Sure of itself, but the model may know better (an artist taken from before a dash).
    expect(ask("Bаста - Вязки (ПРЕМЬЕРА)", "music lover 2019")).toBe(true);
    expect(ask("2019 - Вязки", "someone")).toBe(true);
    expect(ask("Вязки (Official Audio)", "Баста")).toBe(true);
    // Unsure.
    expect(ask("Вязки", "music lover 2019")).toBe(true);
    // Nothing to check: the artist's own upload, left as it is.
    expect(ask("Вязки", "Баста")).toBe(false);
  });

  it("shows a guess only when sure, and only for the title it was asked about", () => {
    useAiNames.getState().add(
      [
        { trackId: 1, artist: "Баста", title: "Вязки", tags: [], confidence: 0.9 },
        { trackId: 2, artist: "Кто-то", title: "Что-то", tags: [], confidence: TRUST - 0.1 },
      ],
      [
        { trackId: 1, title: "Вязки", uploader: "music lover" },
        { trackId: 2, title: "Песня", uploader: "music lover" },
      ],
    );
    const names = useAiNames.getState().names;
    expect(trusted(names.get(1), "Вязки", "music lover")).toEqual({
      artist: "Баста",
      title: "Вязки",
    });
    // Renamed since: asked again, not shown.
    expect(trusted(names.get(1), "Вязки (remastered)", "music lover")).toBeNull();
    expect(trusted(names.get(2), "Песня", "music lover")).toBeNull();
  });
});

describe("describing fresh tracks", () => {
  it("picks fresh, unmeasured, unasked tracks once each", () => {
    const pools = [
      {
        source: "stations" as const,
        tracks: [
          track(1),
          track(2, { playbackCount: FRESH_PLAYS * 10 }),
          track(3),
          track(1),
          track(10 ** 15 + 4, { urn: "local:4" }),
        ],
      },
      { source: "related" as const, tracks: [track(5), track(6), track(7)] },
    ];
    const measured = new Map([[3, {}]]);
    const picked = freshCandidates(pools, measured, new Set([6]), 3);
    expect(picked.map((t) => t.id)).toEqual([1, 5, 7]);
  });

  it("sends only what SoundCloud says about a track", () => {
    const ask = askOf(
      track(9, {
        title: "rainy night",
        genre: "Lo-fi",
        tags: Array.from({ length: 14 }, (_, i) => `tag${i}`),
        description: "made at 3 am",
      }),
    );
    expect(Object.keys(ask).sort()).toEqual(
      ["description", "genre", "tags", "title", "trackId", "uploader"].sort(),
    );
    expect(ask.tags).toHaveLength(10);
    expect(ask.uploader).toBe("someone");
  });
});

describe("when the model may be asked", () => {
  const view = (patch: Partial<AiView["config"]>, rest: Partial<AiView> = {}): AiView => ({
    config: {
      kind: "ollama",
      service: null,
      folder: "",
      baseUrl: "http://localhost:11434",
      model: "llama3.2",
      transcribeModel: "whisper-1",
      prices: { inputPerMillion: 0, outputPerMillion: 0, audioPerMinute: 0 },
      capUsd: 1,
      consent: { words: true, names: false, describe: false, transcribe: true },
      ...patch,
    },
    hasKey: false,
    usage: {
      month: "2026-12",
      requests: 0,
      inputTokens: 0,
      outputTokens: 0,
      audioSeconds: 0,
      costUsd: 0,
    },
    paid: false,
    transcribes: false,
    needsKey: false,
    takesKey: false,
    staysHere: true,
    host: "localhost",
    kept: 0,
    ...rest,
  });

  it("needs a provider, consent, a key for Anthropic, and ears for audio", () => {
    expect(aiReady(null, "words")).toBe(false);
    expect(aiReady(view({ kind: null }), "words")).toBe(false);
    expect(aiReady(view({}), "words")).toBe(true);
    expect(aiReady(view({}), "names")).toBe(false);
    expect(aiReady(view({}), "transcribe")).toBe(false);
    expect(aiReady(view({ kind: "anthropic" }, { needsKey: true }), "words")).toBe(false);
    expect(aiReady(view({ kind: "anthropic" }, { needsKey: true, hasKey: true }), "words")).toBe(
      true,
    );
    // A known cloud service needs its key; a local server does not.
    expect(aiReady(view({ kind: "openai", service: "groq" }, { needsKey: true }), "words")).toBe(
      false,
    );
    expect(aiReady(view({ kind: "openai", service: "lmstudio" }), "words")).toBe(true);
    expect(aiReady(view({ kind: "openai" }, { transcribes: true }), "transcribe")).toBe(true);
  });
});
