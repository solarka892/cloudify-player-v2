import { useQueryClient } from "@tanstack/react-query";
import { Check, HeartOff } from "lucide-react";
import { useMemo, useState } from "react";
import type { Track } from "@/api/types";
import { staleLikes, staleWords } from "@/features/library/cleanup";
import { unlikeMany } from "@/features/library/likes";
import { useAllLikes } from "@/features/library/queries";
import { primaryButton, StageActions, StageHeader, StageNote } from "@/features/library/Stage";
import { Shown } from "@/features/names/ArtistName";
import { useSelection } from "@/features/selection/useSelection";
import { Artwork } from "@/ui/Artwork";
import { formatCount, plural } from "@/ui/format";

const TRACKS = ["трек", "трека", "треков"] as const;

/** How many likes the diary says you keep leaving. */
export function useStaleLikes() {
  const likes = useAllLikes();
  const { taste } = useSelection();
  const tracks = useMemo(() => likes.items.map((like) => like.track), [likes.items]);
  return useMemo(() => staleLikes(tracks, taste), [tracks, taste]);
}

/**
 * «Чистка лайков»: what you liked but keep leaving, each with why. Nothing is
 * chosen for you: mark what to take off, and «Убрать» takes off only that,
 * with «Вернуть» in the player.
 */
export function CleanupView({ back }: { back: { label: string; onClick: () => void } }) {
  const stale = useStaleLikes();
  const client = useQueryClient();
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const flip = (id: number) =>
    setChosen((now) => {
      const next = new Set(now);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const picked = stale.filter((one) => chosen.has(one.track.id)).map((one) => one.track);
  const take = (tracks: Track[]) => {
    unlikeMany(client, tracks);
    setChosen(new Set());
  };

  return (
    <>
      <StageHeader
        title="Чистка лайков"
        lead="Что ты лайкнул, но почти всегда пропускаешь — по твоему дневнику. Решаешь ты: отметь, что убрать."
        back={back}
      />
      <StageActions>
        <button
          type="button"
          disabled={picked.length === 0}
          onClick={() => take(picked)}
          className={primaryButton}
        >
          <HeartOff className="size-5" aria-hidden="true" />
          {picked.length > 0
            ? `Убрать из лайков: ${formatCount(picked.length)}`
            : "Убрать отмеченные"}
        </button>
        {stale.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setChosen(
                chosen.size === stale.length
                  ? new Set()
                  : new Set(stale.map((one) => one.track.id)),
              )
            }
            className="h-10 rounded-full bg-[var(--color-smoke)] px-4 font-bold text-[14px] text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] transition-colors hover:bg-[var(--color-smoke-hover)]"
          >
            {chosen.size === stale.length ? "Снять все отметки" : "Отметить все"}
          </button>
        )}
      </StageActions>
      {stale.length === 0 ? (
        <StageNote text="Чистить нечего: лайки, которые ты слушал, ты дослушиваешь. Как только какой-то начнёшь бросать в первые секунды, он появится здесь." />
      ) : (
        <section aria-label="Можно убрать" className="mt-2 max-w-[860px]">
          <p className="mb-3 font-bold text-[13px] text-fg-faint">
            {formatCount(stale.length)} {plural(stale.length, TRACKS)} · на SoundCloud ничего не
            меняется, пока не нажмёшь «Убрать»
          </p>
          <ul>
            {stale.map((one) => {
              const on = chosen.has(one.track.id);
              return (
                <li key={one.track.id}>
                  {/* biome-ignore lint/a11y/useSemanticElements: a whole row that toggles, cover and all, not a bare box */}
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => flip(one.track.id)}
                    className="flex h-14 w-full items-center gap-3 rounded-xl px-2.5 text-left transition-colors hover:bg-tint/5"
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-[22px] shrink-0 place-content-center rounded-md transition-colors ${on ? "bg-glow-1 text-on-glow" : "bg-tint/[0.08]"}`}
                    >
                      {on && <Check className="size-4" strokeWidth={3} />}
                    </span>
                    <Artwork
                      url={one.track.artworkUrl}
                      size={100}
                      className="size-11 shrink-0 rounded-[9px]"
                    />
                    <Shown track={one.track}>
                      {(name) => (
                        <span className="min-w-0 flex-1">
                          <b className="block truncate font-extrabold text-[14.5px] leading-tight">
                            {name.title}
                          </b>
                          <span className="mt-0.5 block truncate font-bold text-[13px] text-fg-faint">
                            {name.artist} · {staleWords(one)}
                          </span>
                        </span>
                      )}
                    </Shown>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
