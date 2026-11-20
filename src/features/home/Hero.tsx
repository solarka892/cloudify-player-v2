import { Pause, Play, SkipForward, SlidersHorizontal, ThumbsDown } from "lucide-react";
import { ApiError } from "@/api/invoke";
import type { Me } from "@/api/types";
import { ArtistName, Shown } from "@/features/names/ArtistName";
import { usePanels } from "@/features/player/panels";
import { currentTrack, usePlayer } from "@/features/player/store";
import { useLoudness } from "@/features/player/useLoudness";
import { useMoment } from "@/features/selection/context";
import { LEARNING_PLAYS } from "@/features/selection/engine";
import { LearnBadge } from "@/features/selection/LearnBadge";
import { MOODS, moodById } from "@/features/selection/moods";
import { type Learning, useSelection } from "@/features/selection/useSelection";
import { liveLevels } from "@/features/sound/live";
import { useSound } from "@/features/sound/settings";
import { useT, type Words } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { Ribbon } from "@/ui/Ribbon";

type HeroWords = Words["home"]["hero"];

const roundButton =
  "grid size-[54px] shrink-0 place-content-center rounded-full bg-[var(--color-smoke)] shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:bg-[var(--color-smoke-hover)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[var(--color-smoke)]";

/** Why there is nothing to play yet; what exactly broke is in «Что не так». */
function selectionProblem(words: HeroWords, error: unknown): string {
  const { kind } = ApiError.from(error);
  if (kind === "network") return words.offline;
  if (kind === "unauthorized") return words.signedOut;
  return words.failed;
}

/** «Как обычно» says honestly how the selection picks: by its rules, or by what it has learned. */
function usualLine(words: HeroWords, learning: Learning, plays: number): string {
  switch (learning) {
    case "rules":
      return words.rules;
    case "learning":
      return words.learning(plays, LEARNING_PLAYS);
    case "learned":
      return words.learned(plays);
    case "unreadable":
      return words.unreadable;
  }
}

/** «Подборка»: the endless selection, its light, its moods, and the cover that plays. */
export function Hero({ me }: { me: Me }) {
  const t = useT();
  const words = t.home.hero;
  const selection = useSelection();
  const active = usePlayer((s) => s.source?.kind === "selection" && s.index >= 0);
  const playing = usePlayer((s) => s.playing);
  const nowPlaying = usePlayer(currentTrack);
  const mood = moodById(selection.mood);
  const shown = active ? nowPlaying : selection.preview;
  const loudness = useLoudness(nowPlaying ?? shown);
  const dancing = useSound((s) => s.settings.dancing);
  const likes = me.user.likesCount;
  const deskOpen = usePanels((s) => s.desk);
  const activity = useMoment((s) => s.activity);
  const hard = useMoment((s) => (s.hard ? s.hard.value : 0));
  const dark = useMoment((s) => (s.dark ? s.dark.value : 0));
  const momentSet = activity !== null || hard !== 0 || dark !== 0;
  const shifts = t.selection.moment.shifts;
  const momentLabel = momentSet
    ? [
        activity ? t.selection.moment.activities[activity] : null,
        hard !== 0 ? shifts[hard > 0 ? "harder" : "calmer"] : null,
        dark !== 0 ? shifts[dark > 0 ? "darker" : "lighter"] : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : words.mood;

  let line =
    selection.mood === "usual"
      ? usualLine(words, selection.learning, selection.plays)
      : t.selection.moodLine(selection.mood, likes);
  if (selection.status === "error") line = selectionProblem(words, selection.error);
  else if (selection.status === "empty") {
    line =
      selection.mood === "usual" || selection.mood === "fav"
        ? words.noLikes
        : activity === "running" || activity === "sleep"
          ? words.needsMeasured(t.selection.moment.activities[activity])
          : active
            ? words.noneWhilePlaying
            : words.none;
  }

  const ready = selection.status === "ready";
  const onListen = () => {
    if (active) usePlayer.getState().toggle();
    else selection.start();
  };
  const onSkip = () => {
    if (active) usePlayer.getState().next("skip");
    else selection.start(1);
  };
  const onDislike = () => {
    if (active) usePlayer.getState().next("dislike");
  };

  return (
    <section
      aria-labelledby="selection-title"
      className="grain relative isolate overflow-clip bg-ground"
    >
      <Ribbon
        playing={playing && nowPlaying !== null}
        energy={mood.light.energy}
        pace={mood.light.pace}
        loudness={loudness}
        live={dancing ? liveLevels : null}
        className="absolute inset-x-0 top-10 h-[440px] w-full"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[120px] bg-linear-to-b from-transparent to-ground"
      />
      {/* On a phone it stacks: the word, its line, the actions (the pill across the width, the
          rounds under it), the moods in one row that scrolls sideways, then what would play as
          a small cover with its name. */}
      <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto] gap-x-12 px-14 pt-[clamp(88px,13vh,112px)] pb-[42px] phone:grid-cols-1 phone:px-4 phone:pt-[calc(var(--phone-top)+24px)] phone:pb-8">
        <div className="@container min-w-0">
          <h1
            id="selection-title"
            className="whitespace-nowrap font-display font-extrabold text-[length:min(132px,15cqi)] leading-[0.92] tracking-[-0.055em] [text-shadow:0_10px_50px_var(--color-haze)] phone:text-[length:min(56px,15cqi)]"
          >
            {words.title}
          </h1>
          <p className="mt-[18px] min-h-[2.9em] max-w-[42ch] text-[17px] text-tint/80 leading-[1.45] [text-shadow:0_2px_16px_var(--color-haze)] phone:mt-3 phone:text-[15px]">
            {selection.status === "loading" ? words.gathering : line}
          </p>
          <div className="mt-[26px] flex items-center gap-3 phone:mt-5 phone:flex-wrap">
            <button
              type="button"
              onClick={onListen}
              disabled={!active && !ready}
              className="flex h-[54px] items-center gap-2.5 rounded-full bg-pill pr-[26px] pl-5 font-extrabold text-[16px] text-ink transition-transform duration-150 ease-out hover:scale-[1.03] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 phone:w-full phone:justify-center"
            >
              {active && playing ? (
                <Pause className="size-5 fill-current stroke-none" aria-hidden="true" />
              ) : (
                <Play className="size-5 fill-current stroke-none" aria-hidden="true" />
              )}
              {active && playing ? words.pause : words.play}
            </button>
            <button
              type="button"
              onClick={onSkip}
              disabled={!active && (!ready || selection.queue.length < 2)}
              aria-label={words.next}
              title={words.next}
              className={roundButton}
            >
              <SkipForward className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onDislike}
              disabled={!active}
              aria-label={words.notThis}
              title={words.notThisHint}
              className={roundButton}
            >
              <ThumbsDown className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-desk-toggle
              onClick={() => usePanels.getState().showDesk()}
              aria-expanded={deskOpen}
              aria-controls="selection-desk"
              aria-label={words.tune}
              title={words.tune}
              className={`${roundButton} ${deskOpen ? "bg-smoke-hover" : ""}`}
            >
              <SlidersHorizontal className="size-5" aria-hidden="true" />
            </button>
          </div>
          <fieldset className="mt-[22px] flex flex-wrap items-center gap-2 phone:-mx-4 phone:mt-5 phone:min-w-0 phone:flex-nowrap phone:overflow-x-auto phone:whitespace-nowrap phone:px-4 phone:scrollbar-none">
            <legend className="sr-only">{words.moods}</legend>
            {MOODS.filter(
              // «Бодрее» and «Спокойнее» gave way to the mood sliders; one chosen elsewhere still shows.
              (option) =>
                (option.id !== "up" && option.id !== "calm") || option.id === selection.mood,
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={option.id === selection.mood}
                onClick={() => selection.chooseMood(option.id)}
                className="h-9 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:text-fg aria-pressed:bg-pill aria-pressed:text-ink aria-pressed:shadow-none"
              >
                {t.selection.moods[option.id]}
              </button>
            ))}
            <button
              type="button"
              data-desk-toggle
              onClick={() => usePanels.getState().showDesk(true)}
              aria-pressed={momentSet}
              title={words.moodHint}
              className="h-9 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors duration-150 hover:text-fg aria-pressed:bg-pill aria-pressed:text-ink aria-pressed:shadow-none"
            >
              {momentLabel}
            </button>
            <LearnBadge learning={selection.learning} plays={selection.plays} onLight />
          </fieldset>
        </div>
        <figure className="-mt-1 -mb-[30px] w-[clamp(220px,21vw,300px)] min-w-0 phone:mt-6 phone:mb-0 phone:flex phone:w-full phone:items-center phone:gap-3.5">
          {shown ? (
            <Artwork
              url={shown.artworkUrl}
              size={500}
              eager
              className="aspect-square w-full rounded-[26px] shadow-[0_30px_60px_-24px_var(--color-shadow)] phone:w-16 phone:shrink-0 phone:rounded-[14px]"
            />
          ) : (
            <div className="aspect-square w-full rounded-[26px] bg-panel/70 phone:w-16 phone:shrink-0 phone:rounded-[14px]" />
          )}
          <figcaption
            key={shown?.id ?? "none"}
            className="text-in mt-4 min-h-[44px] phone:mt-0 phone:min-w-0 phone:flex-1"
          >
            {shown && (
              <Shown track={shown}>
                {(name) => (
                  <>
                    <b className="block truncate font-bold text-[19px] leading-tight phone:text-[16px]">
                      {name.title}
                    </b>
                    {shown.user && (
                      <ArtistName
                        track={shown}
                        name={name}
                        className="block max-w-full truncate rounded text-left font-bold text-fg-muted transition-colors duration-150 hover:text-fg"
                      />
                    )}
                  </>
                )}
              </Shown>
            )}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
