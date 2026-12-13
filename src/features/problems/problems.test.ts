import { QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/invoke";
import { queryClient } from "@/app/queryClient";
import { isActive, useConnection, useProblems } from "@/features/problems/store";
import { watchConnection } from "@/features/problems/watch";
import {
  crashWords,
  detailsOf,
  expiredWords,
  likeWords,
  loadWords,
  type Part,
  partOf,
  reportOf,
} from "@/features/problems/words";
import { useLang } from "@/i18n/lang";
import { describeError } from "@/ui/errors";

// Rust's word that the way to the internet changed, said by the test instead.
const network = vi.hoisted(() => ({ changed: null as (() => void) | null }));
vi.mock("@/api/network", () => ({
  onNetworkChange: (then: () => void) => {
    network.changed = then;
    return () => {
      network.changed = null;
    };
  },
}));

// SoundCloud's own page, out of sight, has no renewed session to give.
vi.mock("@/api/session", async (original) => ({
  ...(await original<typeof import("@/api/session")>()),
  signInSilently: () => Promise.resolve(null),
}));

const playlists = { name: "Плейлисты", form: "pl" } as const;
const history = { name: "История", form: "f" } as const;
const playlist = { name: "Плейлист", form: "m" } as const;

describe("words", () => {
  it("agree with what broke", () => {
    const failed = new ApiError("api", "SoundCloud answered 502: …", 502);
    expect(loadWords(playlists, failed).title).toBe("Плейлисты не загрузились");
    expect(loadWords(history, failed).title).toBe("История не загрузилась");
    expect(loadWords(playlist, failed).title).toBe("Плейлист не загрузился");
    expect(loadWords(playlists, failed, true).title).toBe("Плейлисты загрузились не до конца");
    expect(crashWords(history).title).toBe("История сломалась");
  });

  it("say what happens next without a network", () => {
    const offline = new ApiError("network", "network error: dns");
    const words = loadWords(history, offline);
    expect(words.title).toBe("История не успела загрузиться");
    expect(words.text).toBe("Нет сети. Догрузится сама, как только появится интернет.");
    expect(words.short).toBe("Нет сети");
  });

  it("count down when SoundCloud asks to wait", () => {
    const words = loadWords(playlists, new ApiError("rate-limited", "slow down", 429, 20));
    expect(words.title).toBe("SoundCloud просит подождать");
    expect(words.text).toContain("Плейлисты догрузятся сами через 20 с");
  });

  it("turn a refused sign-in into one message", () => {
    expect(loadWords(playlists, new ApiError("unauthorized", "refused", 401))).toEqual(
      expiredWords(),
    );
    expect(expiredWords().title).toBe("Вход устарел");
  });

  it("tell the bot filter apart from other refusals of a like", () => {
    const filtered = likeWords("Альма-матер", true, new ApiError("bot-filtered", "dd", 403));
    expect(filtered.title).toBe("SoundCloud не пустил лайк");
    expect(filtered.text).toContain("сердечко у «Альма-матер» не поставилось");
    expect(filtered.short).toBe("Лайк не прошёл");
    const offline = likeWords("Альма-матер", false, new ApiError("network", "dns"));
    expect(offline.title).toBe("Лайк не снялся");
    expect(offline.text).toBe("Сердечко у «Альма-матер» осталось. Нет сети.");
  });

  it("name the part a query fills, and keep quiet about the rest", () => {
    expect(partOf(["library", "playlists", "all"])?.name).toBe("Плейлисты");
    expect(partOf(["library", "history"])?.form).toBe("f");
    expect(partOf(["search", "molchat doma", "tracks", {}])?.name).toBe("Найденные треки");
    expect(partOf(["search", "suggest", "molch"])).toBeNull();
    expect(partOf(["waveform", "https://wave"])).toBeNull();
    expect(partOf(["session"])).toBeNull();
    // The home page below «Подборка»: SoundCloud's rows, its own playlists, the feed.
    expect(partOf(["home", "selections"])).toEqual({ name: "Подборки SoundCloud", form: "pl" });
    expect(
      partOf(["system-playlist", "soundcloud:system-playlists:trending-by-genre:house"]),
    ).toEqual({ name: "Плейлист", form: "m" });
    expect(loadWords(partOf(["home", "feed"]) as Part, new ApiError("api", "502")).title).toBe(
      "Лента не загрузилась",
    );
    // The notifications panel is a part; what the bell's dot asks every few minutes is not.
    expect(partOf(["inbox", "notifications"])?.name).toBe("Уведомления");
    expect(partOf(["inbox", "newest-notifications"])).toBeNull();
  });

  it("say what SoundCloud answered, and to what", () => {
    const filtered = new ApiError("bot-filtered", "DataDome refused", 403);
    filtered.command = "like_track";
    const details = detailsOf(filtered);
    expect(details.answer).toBe("403 Forbidden · защита от ботов DataDome");
    expect(details.asked).toBe("Лайк (like_track)");
    expect(detailsOf(new ApiError("network", "dns")).answer).toBe("Не ответил: нет сети");
    const crash = detailsOf(new ApiError("app", "TypeError: x is null"), true, "\n at A\n at B");
    expect(crash.answer).toContain("ошибка в самом приложении");
    expect(crash.message).toBe("TypeError: x is null\nat A\nat B");
    const report = reportOf("Лайк не прошёл", Date.UTC(2026, 10, 4, 12), details);
    expect(report).toContain("Cloudify: Лайк не прошёл");
    expect(report).toContain("Что спрашивали: Лайк (like_track)");
  });
});

describe("words in English", () => {
  afterEach(() => useLang.setState({ lang: "ru" }));

  it("never need to agree with what broke", () => {
    useLang.setState({ lang: "en" });
    const failed = new ApiError("api", "SoundCloud answered 502: …", 502);
    // «Подписки» are many in Russian, one list in English: nothing in the sentence minds.
    const following = partOf(["library", "followings"]) as Part;
    expect(following.name).toBe("Following");
    expect(loadWords(following, failed).title).toBe("Following didn't load");
    expect(loadWords(following, failed, true).title).toBe("Following didn't fully load");
    expect(crashWords(following).title).toBe("Following crashed");
    const offline = loadWords(following, new ApiError("network", "dns"));
    expect(offline.title).toBe("Following couldn't load");
    expect(offline.short).toBe("No connection");
    expect(loadWords(following, new ApiError("rate-limited", "slow down", 429, 20)).text).toBe(
      "Too many requests in a row. Following will load automatically in 20 s.",
    );
  });

  it("say what did not happen, why, and what SoundCloud answered", () => {
    useLang.setState({ lang: "en" });
    const offline = likeWords("Alma Mater", true, new ApiError("network", "dns"));
    expect(offline.title).toBe("Like didn't go through");
    expect(offline.text).toBe("The heart on “Alma Mater” didn't stick. No connection.");
    expect(loadWords(playlists, new ApiError("unauthorized", "refused", 401)).title).toBe(
      "Sign-in expired",
    );
    expect(describeError(new ApiError("not-found", "gone", 404))).toBe(
      "This is no longer on SoundCloud.",
    );
    const filtered = new ApiError("bot-filtered", "DataDome refused", 403);
    filtered.command = "like_track";
    const details = detailsOf(filtered);
    expect(details.answer).toBe("403 Forbidden · DataDome bot protection");
    expect(details.asked).toBe("Like (like_track)");
    const report = reportOf("Like didn't go through", Date.UTC(2026, 10, 4, 12), details);
    expect(report).toContain("Asked for: Like (like_track)");
    expect(report).toContain("2026");
  });
});

describe("the list of problems", () => {
  afterEach(() => useProblems.setState({ list: [], open: false, focus: null, pings: 0 }));

  const add = (id: string, kind: "load" | "action" = "load") =>
    useProblems.getState().add({
      id,
      kind,
      title: id,
      text: "",
      short: id,
      error: new ApiError("api", "502", 502),
      cause: null,
    });

  it("replaces a problem that happens again instead of listing it twice", () => {
    add("a");
    add("b");
    add("a");
    expect(useProblems.getState().list.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("keeps a solved problem a while, as solved", () => {
    add("a");
    useProblems.getState().resolve("a");
    const [solved] = useProblems.getState().list;
    expect(solved && isActive(solved)).toBe(false);
    add("a");
    expect(useProblems.getState().list.filter(isActive)).toHaveLength(1);
  });

  it("forgets old solved problems", () => {
    for (let i = 0; i < 20; i++) {
      add(`p${i}`);
      useProblems.getState().resolve(`p${i}`);
    }
    add("now");
    expect(useProblems.getState().list.length).toBeLessThanOrEqual(13);
  });

  it("catches the eye only for things that did not happen", () => {
    add("load");
    expect(useProblems.getState().pings).toBe(0);
    add("like", "action");
    expect(useProblems.getState().pings).toBe(1);
  });
});

describe("the connection", () => {
  afterEach(() =>
    useConnection.setState({ offline: false, backAt: null, expired: false, asking: false }),
  );

  it("remembers when the network came back", () => {
    useConnection.getState().found();
    expect(useConnection.getState().backAt).toBeNull();
    useConnection.getState().lost();
    useConnection.getState().found();
    expect(useConnection.getState().offline).toBe(false);
    expect(useConnection.getState().backAt).not.toBeNull();
  });

  it("asks for the sign-in once, when it expires", () => {
    useConnection.getState().expire();
    expect(useConnection.getState().asking).toBe(true);
    useConnection.getState().ask(false);
    useConnection.getState().expire();
    expect(useConnection.getState().asking).toBe(false);
    useConnection.getState().renewed();
    expect(useConnection.getState().expired).toBe(false);
  });

  it("asks for every list again when a VPN is switched on or off", async () => {
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
    const likes = ["library", "likes", "all"];
    queryClient.setQueryData(likes, { pages: [], pageParams: [] });
    const stop = watchConnection(queryClient);
    expect(queryClient.getQueryState(likes)?.isInvalidated).toBe(false);

    network.changed?.();
    await vi.waitFor(() => expect(queryClient.getQueryState(likes)?.isInvalidated).toBe(true));

    stop();
    expect(network.changed).toBeNull();
    vi.unstubAllGlobals();
    queryClient.clear();
  });
});

describe("queries that fail", () => {
  afterEach(() => {
    queryClient.clear();
    useProblems.setState({ list: [], open: false, focus: null, pings: 0 });
    useConnection.setState({ offline: false, backAt: null, expired: false, asking: false });
  });

  /** A part on screen asking for its list; resolves once the query settles. */
  function watch(key: readonly unknown[], answer: () => Promise<unknown>) {
    const observer = new QueryObserver(queryClient, {
      queryKey: key,
      queryFn: answer,
      retry: false,
    });
    return new Promise<() => void>((done) => {
      const stop = observer.subscribe((result) => {
        if (result.status !== "pending" && result.fetchStatus === "idle") done(stop);
      });
    });
  }

  it("become a problem, which the next success solves", async () => {
    let fail = true;
    const answer = () =>
      fail ? Promise.reject(new ApiError("api", "502", 502)) : Promise.resolve({ items: [] });
    const stop = await watch(["library", "playlists"], answer);
    const [problem] = useProblems.getState().list;
    expect(problem?.title).toBe("Плейлисты не загрузились");
    expect(problem?.retry).toBeTypeOf("function");

    fail = false;
    await queryClient.refetchQueries({ queryKey: ["library", "playlists"] });
    expect(useProblems.getState().list.filter(isActive)).toHaveLength(0);
    stop();
  });

  it("without a network, mark the app offline and load by themselves later", async () => {
    const stop = await watch(["library", "history"], () =>
      Promise.reject(new ApiError("network", "dns")),
    );
    expect(useConnection.getState().offline).toBe(true);
    const [problem] = useProblems.getState().list;
    expect(problem?.title).toBe("История не успела загрузиться");
    expect(problem?.retry).toBeUndefined();
    stop();
  });

  it("with a refused sign-in, renew it quietly, then ask for it once instead of listing every part", async () => {
    const stop = await watch(["library", "likes"], () =>
      Promise.reject(new ApiError("unauthorized", "refused", 401)),
    );
    // First a quiet try to renew it; only when that gives nothing is the person asked.
    await vi.waitFor(() => expect(useConnection.getState().expired).toBe(true));
    expect(useProblems.getState().list.map((p) => p.id)).toEqual(["session"]);
    stop();
  });

  it("stay quiet when nobody on screen asked", async () => {
    await queryClient
      .fetchQuery({
        queryKey: ["playlist", 1],
        queryFn: () => Promise.reject(new ApiError("api", "502", 502)),
        retry: false,
      })
      .catch(() => {});
    expect(useProblems.getState().list).toHaveLength(0);
  });
});
