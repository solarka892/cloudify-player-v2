import { useEffect, useRef, useState } from "react";
import { useCatalog } from "@/features/catalog/store";
import { KEEP } from "@/features/diary/Menus";
import { useDiarySettings, useEraseDiary, useKeepDays } from "@/features/diary/queries";
import { hasLinkTrap, useLinkTrap } from "@/features/links/linkTrap";
import { actionPill, Choice, SettingRow, SettingsGroup, yesPill } from "@/features/settings/parts";
import { StorageList } from "@/features/storage/StoragePanel";
import { useT } from "@/i18n";
import { Switch } from "@/ui/Switch";

// «Хранилище и приватность»: what lies on this computer and a way to let each
// part go, how long the diary keeps, the link trap, and plainly where the app
// goes on the network and where the sign-in is kept.

export function StorageSettings() {
  const t = useT();
  const words = t.settings.storage;
  const linkTrap = useLinkTrap((s) => s.on);
  const catalog = useCatalog((s) => s.on);

  return (
    <>
      <SettingsGroup title={words.here}>
        <StorageList />
      </SettingsGroup>
      <DiaryGroup />
      <SettingsGroup title={words.privacy}>
        {hasLinkTrap && (
          <SettingRow name={t.shell.linkTrap.label} hint={t.shell.linkTrap.hint}>
            <Switch
              on={linkTrap}
              label={t.shell.linkTrap.label}
              onChange={(on) => useLinkTrap.getState().setOn(on)}
            />
          </SettingRow>
        )}
        <SettingRow name={words.catalog} hint={words.catalogHint}>
          <Switch
            on={catalog}
            label={words.catalog}
            onChange={(on) => useCatalog.getState().setOn(on)}
          />
        </SettingRow>
        <SettingRow name={words.whereTo} hint={words.whereToText} />
        <SettingRow name={words.signIn} hint={words.signInText} />
      </SettingsGroup>
    </>
  );
}

/** How long the diary keeps, and erasing it — asked once, in place. */
function DiaryGroup() {
  const t = useT();
  const words = t.settings.storage;
  const diary = t.diary;
  const settings = useDiarySettings();
  const keep = useKeepDays();
  const erase = useEraseDiary();
  const [asking, setAsking] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);
  const data = settings.data;

  useEffect(() => {
    if (asking) yes.current?.focus();
  }, [asking]);

  return (
    <SettingsGroup title={words.diary}>
      {settings.isError && !data ? (
        <SettingRow name={diary.keepTitle} hint={words.diaryUnread} />
      ) : (
        <>
          <SettingRow name={diary.keepTitle} hint={diary.keepText}>
            <Choice
              label={diary.keepTitle}
              value={data ? (data.keepDays ?? 0) : null}
              options={KEEP.map((days) => ({ id: days ?? 0, name: diary.keepOption(days) }))}
              disabled={!data || keep.isPending}
              onChange={(id) => {
                const days = id === 0 ? null : id;
                if (data && data.keepDays !== days) keep.mutate(days);
              }}
            />
          </SettingRow>
          <SettingRow
            name={diary.eraseAll}
            hint={asking && data ? diary.eraseAsk(data.plays) : diary.records(data?.plays ?? 0)}
          >
            {asking ? (
              <>
                <button
                  ref={yes}
                  type="button"
                  onClick={() => {
                    erase.mutate();
                    setAsking(false);
                  }}
                  className={yesPill}
                >
                  {diary.erase}
                </button>
                <button type="button" onClick={() => setAsking(false)} className={actionPill}>
                  {diary.dontErase}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={!data || data.plays === 0 || erase.isPending}
                onClick={() => setAsking(true)}
                className={actionPill}
              >
                {diary.erase}
              </button>
            )}
          </SettingRow>
        </>
      )}
    </SettingsGroup>
  );
}
