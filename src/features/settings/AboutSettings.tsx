import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  Bug,
  Clapperboard,
  Code,
  Gauge,
  Globe,
  RefreshCw,
  Scale,
  Send,
} from "lucide-react";
import { appInfo, isMobileApp, isTauri, openProjectPage, type ProjectPage } from "@/api/app";
import { usePlayer } from "@/features/player/store";
import { actionPill, SettingRow, SettingsGroup, yesPill } from "@/features/settings/parts";
import { canUpdate, useUpdate } from "@/features/update/store";
import { useT } from "@/i18n";
import { drawingReport, lightDrawing } from "@/ui/drawing";
import { Mark } from "@/ui/Mark";

// «О приложении»: the name and version, the disclaimer the app owes wherever
// it describes itself, the project's pages and the licences.

const PAGES: readonly { id: "issues" | "license"; icon: typeof Bug }[] = [
  { id: "issues", icon: Bug },
  { id: "license", icon: Scale },
];

/** Where Cloudify is online, in «Cloudify в сети». GitHub is the project's home page. */
const LINKS: readonly {
  id: Exclude<ProjectPage, "issues" | "license">;
  word: "telegram" | "tiktok" | "site" | "github";
  icon: typeof Bug;
}[] = [
  { id: "telegram", word: "telegram", icon: Send },
  { id: "tiktok", word: "tiktok", icon: Clapperboard },
  { id: "site", word: "site", icon: Globe },
  { id: "home", word: "github", icon: Code },
];

export function AboutSettings() {
  const t = useT();
  const words = t.settings.about;
  const info = useQuery({
    queryKey: ["app", "info"],
    queryFn: appInfo,
    enabled: isTauri(),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const open = (page: ProjectPage) =>
    void openProjectPage(page).catch(() => usePlayer.getState().say(words.openFailed));

  return (
    <>
      <SettingsGroup>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
          <span className="flex items-center gap-3">
            <Mark className="size-10 text-glow-1" />
            <b className="font-display font-extrabold text-[26px] leading-none tracking-[-0.04em]">
              Cloudify
            </b>
          </span>
          <span className="font-bold text-[13.5px] text-fg-muted tabular-nums">
            {info.data ? words.version(info.data.version) : words.versionUnknown}
          </span>
        </div>
        <p className="py-3.5 font-extrabold text-[14.5px] leading-snug">{t.session.disclaimer}</p>
      </SettingsGroup>
      {canUpdate && <UpdateGroup />}
      <SettingsGroup>
        <SettingRow name={words.links.title} hint={words.links.hint} below>
          {LINKS.map(({ id, word, icon: Icon }) => (
            <button key={id} type="button" onClick={() => open(id)} className={actionPill}>
              <Icon aria-hidden="true" />
              {words.links[word]}
            </button>
          ))}
        </SettingRow>
        {/* Who made it: a name to see, not a link to follow. */}
        <p className="flex flex-wrap items-baseline gap-x-2 py-3.5 font-extrabold text-[14.5px]">
          <span className="text-fg-muted">{words.links.developer}</span>
          <b className="font-display font-extrabold text-[18px] text-glow-1 tracking-[-0.02em]">
            solarka892
          </b>
        </p>
      </SettingsGroup>
      <SettingsGroup>
        <SettingRow name={words.openSource} hint={words.openSourceText} below>
          {PAGES.map(({ id, icon: Icon }) => (
            <button key={id} type="button" onClick={() => open(id)} className={actionPill}>
              <Icon aria-hidden="true" />
              {words[id]}
            </button>
          ))}
        </SettingRow>
      </SettingsGroup>
      {!isMobileApp() && <DrawingGroup />}
      <SettingsGroup>
        <SettingRow name={words.thanks} hint={words.thanksText} />
      </SettingsGroup>
    </>
  );
}

/** «Обновления»: is there a newer Cloudify, and the press that installs it. */
function UpdateGroup() {
  const words = useT().settings.about.update;
  const available = useUpdate((s) => s.available);
  const phase = useUpdate((s) => s.phase);
  const progress = useUpdate((s) => s.progress);
  const error = useUpdate((s) => s.error);
  const checkedAt = useUpdate((s) => s.checkedAt);
  const busy = phase === "downloading" || phase === "installing";
  const hint = available
    ? words.available(available.version, available.current)
    : phase === "failed" && error
      ? words.failedHint(error)
      : checkedAt
        ? words.newestHint
        : words.lead;
  return (
    <SettingsGroup>
      <SettingRow name={words.title} hint={hint}>
        {available ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void useUpdate.getState().install()}
            className={`${yesPill} gap-1.5 tabular-nums [&_svg]:size-4`}
          >
            <ArrowDownToLine aria-hidden="true" />
            {phase === "installing"
              ? words.installing
              : phase === "downloading"
                ? progress !== null
                  ? words.downloadingPercent(Math.round(progress * 100))
                  : words.downloading
                : words.install}
          </button>
        ) : (
          <button
            type="button"
            disabled={phase === "checking"}
            onClick={() => void useUpdate.getState().check({ loud: true })}
            className={actionPill}
          >
            <RefreshCw aria-hidden="true" className={phase === "checking" ? "animate-spin" : ""} />
            {phase === "checking" ? words.checking : words.check}
          </button>
        )}
      </SettingRow>
      {available?.notes && <SettingRow name={words.notes} hint={available.notes} below />}
    </SettingsGroup>
  );
}

/**
 * What the window draws with and how fast, measured when the section opens: the
 * lines to send when the light or the window lags (as it did on a Windows computer).
 */
function DrawingGroup() {
  const words = useT().settings.about;
  const report = useQuery({
    queryKey: ["app", "drawing"],
    queryFn: drawingReport,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const line = "flex justify-between gap-4 py-1.5 font-bold text-[13.5px]";
  const fps = report.data?.fps;
  return (
    <SettingsGroup title={words.drawTitle}>
      <p className="max-w-[62ch] pt-1 pb-2 font-bold text-[13px] text-fg-faint leading-snug">
        {words.drawText}
      </p>
      <div className={line}>
        <span className="text-fg-muted">{words.gpu}</span>
        <span className="min-w-0 truncate text-right select-text">
          {report.isFetching ? words.measuring : (report.data?.gpu ?? words.unknown)}
        </span>
      </div>
      <div className={line}>
        <span className="text-fg-muted">{words.fps}</span>
        <span className="tabular-nums select-text">
          {report.isFetching ? words.measuring : fps === null ? words.fpsHidden : fps}
        </span>
      </div>
      {lightDrawing() && <p className={`${line} text-fg-muted`}>{words.liteOn}</p>}
      <div className="pt-2 pb-3">
        <button
          type="button"
          disabled={report.isFetching}
          onClick={() => void report.refetch()}
          className={actionPill}
        >
          <Gauge aria-hidden="true" />
          {words.measureAgain}
        </button>
      </div>
    </SettingsGroup>
  );
}
