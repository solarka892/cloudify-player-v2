import { ArrowDownToLine } from "lucide-react";
import { useUpdate } from "@/features/update/store";
import { useT } from "@/i18n";

/**
 * The top bar's white round with an arrow, shown while a newer Cloudify waits.
 * One press downloads it, installs it and restarts; while it downloads, a ring
 * round the edge fills up. (The player also says «Вышла версия …» once, with
 * «Обновить»; «О приложении» shows the version and what is new.)
 */
export function UpdateButton() {
  const words = useT().settings.about.update;
  const available = useUpdate((s) => s.available);
  const phase = useUpdate((s) => s.phase);
  const progress = useUpdate((s) => s.progress);
  if (!available) return null;
  const busy = phase === "downloading" || phase === "installing";
  const label = busy
    ? phase === "installing"
      ? words.installing
      : progress !== null
        ? words.downloadingPercent(Math.round(progress * 100))
        : words.downloading
    : words.short(available.version);
  const filled = busy ? Math.round((progress ?? 0.08) * 360) : 0;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void useUpdate.getState().install()}
      aria-label={label}
      title={busy ? label : `${label} · ${words.restartHint}`}
      className="relative grid size-[38px] shrink-0 place-content-center rounded-full bg-pill text-ink transition-transform duration-150 hover:scale-[1.06] active:scale-[0.96] disabled:hover:scale-100 phone:hidden"
      style={
        busy
          ? {
              // The download's ring: the filled part of the edge.
              background: `conic-gradient(var(--color-pill) ${filled}deg, color-mix(in oklab, var(--color-pill) 45%, transparent) 0deg)`,
            }
          : undefined
      }
    >
      <ArrowDownToLine
        className={`size-[18px] ${busy ? "animate-pulse" : ""}`}
        strokeWidth={2.5}
        aria-hidden="true"
      />
    </button>
  );
}
