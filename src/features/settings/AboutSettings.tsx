import { useQuery } from "@tanstack/react-query";
import { Bug, ExternalLink, Scale } from "lucide-react";
import { appInfo, isTauri, openProjectPage, type ProjectPage } from "@/api/app";
import { usePlayer } from "@/features/player/store";
import { actionPill, SettingRow, SettingsGroup } from "@/features/settings/parts";
import { useT } from "@/i18n";
import { Mark } from "@/ui/Mark";

// «О приложении»: the name and version, the disclaimer the app owes wherever
// it describes itself, the project's pages and the licences.

const PAGES: readonly { id: ProjectPage; icon: typeof Bug }[] = [
  { id: "home", icon: ExternalLink },
  { id: "issues", icon: Bug },
  { id: "license", icon: Scale },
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
      <SettingsGroup>
        <SettingRow name={words.thanks} hint={words.thanksText} />
      </SettingsGroup>
    </>
  );
}
