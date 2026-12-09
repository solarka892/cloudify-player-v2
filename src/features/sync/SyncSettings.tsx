import { Cloud, FolderOpen, Laptop, RefreshCw, Unplug } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isAndroidApp } from "@/api/app";
import { type CloudPlace, syncRevealFolder } from "@/api/sync";
import { actionPill, SettingRow, SettingsGroup, yesPill } from "@/features/settings/parts";
import { useSync } from "@/features/sync/store";
import { locale, useT } from "@/i18n";

/** On Android the only cloud is Google Drive, through a mirror the app keeps: no folders to show. */
const android = isAndroidApp();

// «Синхронизация» in the settings: which cloud's folder this computer syncs
// through (the clouds found here first, the rest greyed out with a word on
// installing their app, and any folder at all), how it is going, what goes
// across, and the other computers on the same folder.

/** «2 минуты назад» / "2 minutes ago", in the chosen language. */
export function ago(at: number, now = Date.now()): string {
  const format = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  const seconds = Math.round((at - now) / 1000);
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["second", 60],
    ["minute", 60],
    ["hour", 24],
    ["day", 30],
    ["month", 12],
  ];
  let value = seconds;
  for (const [unit, size] of steps) {
    if (Math.abs(value) < size) return format.format(unit === "second" ? 0 : value, unit);
    value = Math.round(value / size);
  }
  return format.format(value, "year");
}

export function SyncSettings() {
  const status = useSync((s) => s.status);

  useEffect(() => {
    void useSync.getState().load();
  }, []);

  return (
    <>
      {status?.folder ? <Connected /> : <Clouds />}
      <WhatSyncs />
      {status?.folder && <Devices />}
    </>
  );
}

/** Not connected yet: the clouds of this computer, and any folder. */
function Clouds() {
  const t = useT();
  const words = t.sync;
  const clouds = useSync((s) => s.clouds);
  const [busy, setBusy] = useState<string | null>(null);

  const connect = async (path: string, place: CloudPlace | null) => {
    setBusy(path);
    try {
      await useSync.getState().connect(path, place?.kind ?? null, place?.name ?? path);
    } finally {
      setBusy(null);
    }
  };

  const pick = async () => {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const chosen = await open({ directory: true, multiple: false, title: words.pickTitle });
    if (typeof chosen === "string") await connect(chosen, null);
  };

  return (
    <SettingsGroup title={words.where}>
      <SettingRow name={words.title} hint={android ? words.phoneLead : words.whereLead} />
      {(clouds ?? []).map((place) => (
        <div
          key={`${place.kind}:${place.path ?? "none"}`}
          className={place.path ? undefined : "opacity-55"}
        >
          <SettingRow
            name={place.name}
            hint={android ? words.phoneFolder : (place.path ?? words.notInstalled(place.name))}
          >
            {place.path && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => place.path && void connect(place.path, place)}
                className={yesPill}
              >
                <Cloud aria-hidden="true" className="mr-1.5 size-4" />
                {busy === place.path ? words.connecting : words.connect}
              </button>
            )}
          </SettingRow>
        </div>
      ))}
      {!android && (
        <SettingRow name={words.otherFolder} hint={words.otherFolderHint}>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void pick()}
            className={actionPill}
          >
            <FolderOpen aria-hidden="true" />
            {words.otherFolder}
          </button>
        </SettingRow>
      )}
    </SettingsGroup>
  );
}

/** Connected: where, how it is going, and the ways to sync now, look or stop. */
function Connected() {
  const t = useT();
  const words = t.sync;
  const status = useSync((s) => s.status);
  const clouds = useSync((s) => s.clouds);
  const running = useSync((s) => s.running);
  const progress = useSync((s) => s.progress);
  const waiting = useSync((s) => s.waiting);
  const [asking, setAsking] = useState(false);
  const yes = useRef<HTMLButtonElement>(null);
  // The «… ago» line moves on by itself.
  const [, tick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (asking) yes.current?.focus();
  }, [asking]);

  if (!status?.folder) return null;
  const place = clouds?.find((one) => one.path === status.folder);
  const name = place?.name ?? `${folderName(status.folder)} (${words.ownFolder})`;
  const state = !status.reachable
    ? words.unreachable
    : running
      ? progress
        ? words.progress(words.parts[progress.part], progress.done + 1, progress.total)
        : words.running
      : status.lastSyncAt
        ? words.syncedAgo(ago(status.lastSyncAt))
        : words.never;

  return (
    <SettingsGroup title={words.where}>
      <SettingRow
        name={words.connectedTo(name)}
        hint={
          <>
            <span className="block break-all">{android ? words.phoneFolder : status.folder}</span>
            <span aria-live="polite" className="mt-1 block text-fg-muted">
              {state}
            </span>
            {waiting > 0 && <span className="mt-1 block">{words.waiting(waiting)}</span>}
          </>
        }
      >
        <button
          type="button"
          disabled={running || !status.reachable}
          onClick={() => void useSync.getState().run()}
          className={actionPill}
        >
          <RefreshCw aria-hidden="true" className={running ? "animate-spin" : undefined} />
          {words.now}
        </button>
        {!android && (
          <button
            type="button"
            disabled={!status.reachable}
            onClick={() => void syncRevealFolder()}
            className={actionPill}
          >
            <FolderOpen aria-hidden="true" />
            {words.show}
          </button>
        )}
      </SettingRow>
      <SettingRow name={words.disconnect} hint={asking ? words.disconnectAsk : undefined}>
        {asking ? (
          <>
            <button
              ref={yes}
              type="button"
              onClick={() => {
                setAsking(false);
                void useSync.getState().disconnect();
              }}
              className={yesPill}
            >
              {words.disconnect}
            </button>
            <button type="button" onClick={() => setAsking(false)} className={actionPill}>
              {words.dontDisconnect}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className={actionPill}>
            <Unplug aria-hidden="true" />
            {words.disconnect}
          </button>
        )}
      </SettingRow>
    </SettingsGroup>
  );
}

/** What goes across, in plain words, and what never does. */
function WhatSyncs() {
  const words = useT().sync;
  return (
    <SettingsGroup title={words.what}>
      <SettingRow name={words.settingsRow} hint={words.settingsHint} />
      <SettingRow name={words.laterRow} hint={words.laterHint} />
      <SettingRow name={words.filesRow} hint={words.filesHint} />
      <SettingRow name={words.diaryRow} hint={words.diaryHint} />
      <SettingRow name={words.privacyTitle} hint={words.privacy} />
    </SettingsGroup>
  );
}

/** This computer and the others on the same folder. */
function Devices() {
  const words = useT().sync;
  const status = useSync((s) => s.status);
  if (!status) return null;
  return (
    <SettingsGroup title={words.devices}>
      <SettingRow name={status.deviceName} hint={words.thisDevice}>
        <Laptop aria-hidden="true" className="size-5 text-fg-muted" />
      </SettingRow>
      {status.others.length === 0 ? (
        <SettingRow name={words.others} hint={words.noOthers} />
      ) : (
        status.others.map((device) => (
          <SettingRow
            key={device.id}
            name={device.name}
            hint={words.otherDevice(ago(device.syncedAt))}
          />
        ))
      )}
    </SettingsGroup>
  );
}

/** The last part of a folder's path. */
function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}
