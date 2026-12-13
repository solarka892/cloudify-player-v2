import { Cloud, FolderOpen, KeyRound, Laptop, RefreshCw, Unplug } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isAndroidApp } from "@/api/app";
import { ApiError } from "@/api/invoke";
import {
  type CloudPlace,
  type DriveAccount,
  driveAccount,
  driveForget,
  driveSetClient,
  syncRevealFolder,
} from "@/api/sync";
import { actionPill, SettingRow, SettingsGroup, yesPill } from "@/features/settings/parts";
import { useSync } from "@/features/sync/store";
import { locale, useT } from "@/i18n";

/** On Android the only cloud is Google Drive, through a mirror the app keeps: no folders to show. */
const android = isAndroidApp();

/** Google Drive without its app, on a computer: Cloudify's own mirror, by the person's own key. */
const DIRECT = "google-drive-api";

const field =
  "h-9 w-[220px] max-w-full rounded-xl bg-tint/[0.07] px-3 font-bold text-[13.5px] text-fg outline-none placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-glow-1 focus-visible:outline-offset-2 phone:w-full";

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
      {(clouds ?? []).map((place) =>
        place.kind === DIRECT && !android ? (
          <DirectDrive
            key={place.kind}
            place={place}
            busy={busy !== null}
            connecting={busy === place.path}
            onConnect={() =>
              place.path && void connect(place.path, { ...place, name: words.directName })
            }
          />
        ) : (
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
        ),
      )}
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

/**
 * Google Drive without its app, on a computer: first the person's own Google
 * key (an OAuth client of their Google Cloud project), then «Подключить»,
 * which asks for their yes in the browser.
 */
function DirectDrive({
  place,
  busy,
  connecting,
  onConnect,
}: {
  place: CloudPlace;
  busy: boolean;
  connecting: boolean;
  onConnect: () => void;
}) {
  const words = useT().sync;
  const [account, setAccount] = useState<DriveAccount | null>(null);
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    void driveAccount()
      .then(setAccount)
      .catch(() => setAccount({ hasClient: false, signedIn: false }));
  }, []);

  const save = async () => {
    setSaving(true);
    setNote(null);
    try {
      setAccount(await driveSetClient(id, secret));
      setId("");
      setSecret("");
    } catch (error) {
      setNote(ApiError.from(error).message);
    } finally {
      setSaving(false);
    }
  };

  const forget = async () => {
    setSaving(true);
    try {
      useSync.setState({ status: await driveForget() });
      setAccount({ hasClient: false, signedIn: false });
    } finally {
      setSaving(false);
    }
  };

  if (!account) return null;
  if (!account.hasClient) {
    return (
      <SettingRow name={words.directName} hint={note ?? words.directHint} below>
        <input
          type="text"
          value={id}
          aria-label={words.clientId}
          placeholder={words.clientId}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setId(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
          className={field}
        />
        <input
          type="password"
          value={secret}
          aria-label={words.clientSecret}
          placeholder={words.clientSecret}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setSecret(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter" && id.trim() && secret.trim()) void save();
          }}
          className={field}
        />
        <button
          type="button"
          disabled={saving || !id.trim() || !secret.trim()}
          onClick={() => void save()}
          className={actionPill}
        >
          <KeyRound aria-hidden="true" />
          {words.saveClient}
        </button>
      </SettingRow>
    );
  }
  return (
    <SettingRow
      name={words.directName}
      hint={connecting ? words.waitingBrowser : words.directReady}
    >
      <button
        type="button"
        disabled={busy || saving || !place.path}
        onClick={onConnect}
        className={yesPill}
      >
        <Cloud aria-hidden="true" className="mr-1.5 size-4" />
        {connecting ? words.connecting : words.connect}
      </button>
      <button
        type="button"
        disabled={busy || saving}
        onClick={() => void forget()}
        className={actionPill}
      >
        {words.forgetClient}
      </button>
    </SettingRow>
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
  const direct = status.cloud === DIRECT;
  const name = direct
    ? words.directName
    : (place?.name ?? `${folderName(status.folder)} (${words.ownFolder})`);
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
            <span className="block break-all">
              {android ? words.phoneFolder : direct ? words.directFolder : status.folder}
            </span>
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
        {!android && !direct && (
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
