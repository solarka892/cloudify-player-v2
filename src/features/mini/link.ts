import { emitTo, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import {
  CLOSED_EVENT,
  COMMAND_EVENT,
  GLOBAL_KEY_EVENT,
  type GlobalKey,
  hasMini,
  MINI_LABEL,
  type MiniCommand,
  type MiniPlace,
  type MiniState,
  miniOpen,
  miniToggle,
  PLACE_EVENT,
  READY_EVENT,
  STATE_EVENT,
} from "@/api/mini";
import { useLikedIds, useToggleLike } from "@/features/library/likes";
import { shownName } from "@/features/names/store";
import { currentTrack, hasNext, usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";
import { useLang } from "@/i18n/lang";

// The main window's side of the mini player: it tells the mini window what
// plays and does what is pressed there, and it hears the keys that work from
// anywhere. The music itself never leaves this window.

/** How often, at most, the position is sent while nothing else changes. */
const POSITION_EVERY_MS = 1000;
const PLACE_KEY = "cloudify.mini.place";

export const useMini = create<{ open: boolean }>()(() => ({ open: false }));

function keptPlace(): MiniPlace | null {
  try {
    const kept = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as MiniPlace | null;
    return kept && [kept.x, kept.y, kept.width].every(Number.isFinite) ? kept : null;
  } catch {
    return null;
  }
}

function keepPlace(place: MiniPlace) {
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify(place));
  } catch {
    // Storage unavailable: it opens in the corner next time.
  }
}

/** Opens the mini player (the big window steps aside). */
export function openMini() {
  void miniOpen(keptPlace()).then(
    () => useMini.setState({ open: true }),
    () => usePlayer.getState().say(tr().player.mini.failed),
  );
}

/** Opens the mini player, or closes it and brings the big window back. */
export function toggleMini() {
  void miniToggle(keptPlace()).then(
    (open) => useMini.setState({ open }),
    () => usePlayer.getState().say(tr().player.mini.failed),
  );
}

/** The light's colours as the main window has them now (set by `useCoverGlow`). */
function glowNow(): MiniState["glow"] {
  const style = document.documentElement.style;
  const [a, b, c] = [1, 2, 3].map((i) => style.getPropertyValue(`--glow-${i}`).trim());
  return a && b && c ? [a, b, c] : null;
}

/** Which theme the page is drawn in. */
const themeNow = (): MiniState["theme"] =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";

function stateNow(liked: ReadonlySet<number>): MiniState {
  const s = usePlayer.getState();
  const track = currentTrack(s);
  const name = track ? shownName(track) : null;
  return {
    track:
      track && name
        ? { id: track.id, title: name.title, artist: name.artist, artwork: track.artworkUrl }
        : null,
    playing: s.playing,
    buffering: s.buffering,
    position: s.position,
    duration: s.duration,
    liked: track !== null && liked.has(track.id),
    canNext: hasNext(s),
    glow: glowNow(),
    theme: themeNow(),
    lang: useLang.getState().lang,
  };
}

/** Whether two states differ in more than the position. */
function differs(a: MiniState, b: MiniState): boolean {
  return (
    a.track?.id !== b.track?.id ||
    a.track?.title !== b.track?.title ||
    a.track?.artist !== b.track?.artist ||
    a.track?.artwork !== b.track?.artwork ||
    a.playing !== b.playing ||
    a.buffering !== b.buffering ||
    a.duration !== b.duration ||
    a.liked !== b.liked ||
    a.canNext !== b.canNext ||
    a.glow?.join() !== b.glow?.join() ||
    a.theme !== b.theme ||
    a.lang !== b.lang
  );
}

/** Keeps adding listeners that may arrive after the effect is already gone. */
function listening(adds: Promise<UnlistenFn>[]): () => void {
  let gone = false;
  const offs: UnlistenFn[] = [];
  for (const add of adds) {
    add.then(
      (off) => {
        if (gone) off();
        else offs.push(off);
      },
      () => {},
    );
  }
  return () => {
    gone = true;
    for (const off of offs) off();
  };
}

/**
 * Mounted once by the shell: the mini player's link, and the keys that work
 * from anywhere. Nothing happens on a phone or in a plain browser tab.
 */
export function useMiniLink() {
  const liked = useLikedIds();
  const toggleLike = useToggleLike();
  // Read by the listeners, which are set up once.
  const latest = useRef({ liked, toggleLike });
  latest.current = { liked, toggleLike };
  const open = useMini((s) => s.open);
  const resend = useRef<(() => void) | null>(null);

  // Presses there and keys from anywhere; where the mini window stands; when it goes.
  useEffect(() => {
    if (!hasMini()) return;
    const player = () => usePlayer.getState();
    const like = () => {
      const track = currentTrack(player());
      if (track) latest.current.toggleLike(track, latest.current.liked.has(track.id));
    };
    return listening([
      listen<MiniCommand>(COMMAND_EVENT, ({ payload }) => {
        if (payload === "toggle") player().toggle();
        else if (payload === "next") player().next("skip");
        else if (payload === "previous") player().previous();
        else if (payload === "like") like();
      }),
      listen<GlobalKey>(GLOBAL_KEY_EVENT, ({ payload }) => {
        if (payload === "play") player().toggle();
        else if (payload === "next") player().next("skip");
        else if (payload === "previous") player().previous();
        else if (payload === "mini") toggleMini();
      }),
      listen<MiniPlace>(PLACE_EVENT, ({ payload }) => keepPlace(payload)),
      listen(READY_EVENT, () => useMini.setState({ open: true })),
      listen(CLOSED_EVENT, () => useMini.setState({ open: false })),
    ]);
  }, []);

  // While it is open, the mini window hears every change; the position about once a second.
  useEffect(() => {
    if (!open || !hasMini()) return;
    let sent: MiniState | null = null;
    let sentAt = 0;
    const send = (force = false) => {
      const now = stateNow(latest.current.liked);
      const moved =
        sent !== null &&
        now.position !== sent.position &&
        (Date.now() - sentAt >= POSITION_EVERY_MS || Math.abs(now.position - sent.position) > 2);
      if (!force && sent !== null && !differs(now, sent) && !moved) return;
      sent = now;
      sentAt = Date.now();
      void emitTo(MINI_LABEL, STATE_EVENT, now).catch(() => {});
    };
    send(true);
    const offPlayer = usePlayer.subscribe(() => send());
    const offLang = useLang.subscribe(() => send());
    // The light and the theme are set on <html>: a change there is a change for the mini window.
    const watch = new MutationObserver(() => send());
    watch.observe(document.documentElement, { attributeFilter: ["style", "data-theme"] });
    // A mini window drawn again (opened afresh, reloaded) asks for everything.
    const offReady = listening([listen(READY_EVENT, () => send(true))]);
    resend.current = () => send();
    return () => {
      resend.current = null;
      offPlayer();
      offLang();
      watch.disconnect();
      offReady();
    };
  }, [open]);

  // A like changes outside the player.
  // biome-ignore lint/correctness/useExhaustiveDependencies: sent again whenever the likes change
  useEffect(() => resend.current?.(), [liked]);
}
