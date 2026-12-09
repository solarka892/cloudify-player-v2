import { useState } from "react";
import { isAndroidApp } from "@/api/app";
import {
  type LastfmStatus,
  lastfmBegin,
  lastfmDisconnect,
  lastfmFinish,
  lastfmSaveKeys,
} from "@/api/connect";
import { ApiError } from "@/api/invoke";
import { proxySave, proxyTest } from "@/api/proxy";
import { useDiscord, useLastfm } from "@/features/connect/store";
import { useProxy } from "@/features/proxy/store";
import { actionPill, SettingRow, SettingsGroup, yesPill } from "@/features/settings/parts";
import { useT } from "@/i18n";
import { Switch } from "@/ui/Switch";

// «Подключения»: Last.fm and the Discord status. Both are off until the person
// sets them up; nothing is sent before. The Android app has no Discord on
// the same machine to talk to: only Last.fm (and the proxy) there.

const field =
  "h-9 w-[220px] max-w-full rounded-xl bg-tint/[0.07] px-3 font-bold text-[13.5px] text-fg outline-none placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-glow-1 focus-visible:outline-offset-2 phone:w-full";

export function ConnectSettings() {
  return (
    <>
      <LastfmGroup />
      {!isAndroidApp() && <DiscordGroup />}
      <ProxyGroup />
    </>
  );
}

function LastfmGroup() {
  const t = useT();
  const words = t.connect.lastfm;
  const status = useLastfm((s) => s.status);
  const [key, setKey] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const run = async (job: () => Promise<LastfmStatus>, onError?: (error: ApiError) => string) => {
    setBusy(true);
    setNote(null);
    try {
      useLastfm.getState().set(await job());
    } catch (error) {
      const refused = ApiError.from(error);
      setNote(onError ? onError(refused) : words.failed(refused.message));
      void useLastfm.getState().refresh();
    } finally {
      setBusy(false);
    }
  };

  const saveKeys = () =>
    run(async () => {
      const next = await lastfmSaveKeys(key, secret);
      setKey("");
      setSecret("");
      return next;
    });

  return (
    <SettingsGroup title={words.title}>
      <SettingRow name={words.title} hint={words.about} />
      <SettingRow name={words.keys} hint={status?.hasKeys ? words.keysSaved : words.keysNone}>
        <input
          type="password"
          value={key}
          aria-label={words.keyPlaceholder}
          placeholder={words.keyPlaceholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setKey(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
          className={field}
        />
        <input
          type="password"
          value={secret}
          aria-label={words.secretPlaceholder}
          placeholder={words.secretPlaceholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setSecret(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter" && key.trim() && secret.trim()) void saveKeys();
          }}
          className={field}
        />
        <button
          type="button"
          disabled={busy || !key.trim() || !secret.trim()}
          onClick={() => void saveKeys()}
          className={actionPill}
        >
          {words.save}
        </button>
      </SettingRow>
      {status?.hasKeys && !status.connected && (
        <SettingRow
          name={status.waiting ? words.waiting : words.signIn}
          hint={note ?? (status.waiting ? undefined : words.signInHint)}
        >
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(lastfmBegin)}
            className={status.waiting ? actionPill : yesPill}
          >
            {words.signIn}
          </button>
          {status.waiting && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(lastfmFinish, () => words.notYet)}
              className={yesPill}
            >
              {words.allowed}
            </button>
          )}
        </SettingRow>
      )}
      {status?.connected && (
        <SettingRow
          name={`${words.connectedAs(status.user ?? "")}${words.queued(status.queued)}`}
          hint={note ?? words.rules}
        >
          <button
            type="button"
            disabled={busy}
            title={words.disconnectHint}
            onClick={() => void run(lastfmDisconnect)}
            className={actionPill}
          >
            {words.disconnect}
          </button>
        </SettingRow>
      )}
      {note && !status?.hasKeys && <SettingRow name={note} />}
    </SettingsGroup>
  );
}

function DiscordGroup() {
  const t = useT();
  const words = t.connect.discord;
  const on = useDiscord((s) => s.on);
  const appId = useDiscord((s) => s.appId);
  const [draft, setDraft] = useState(appId);
  const commit = () => useDiscord.getState().setAppId(draft);
  return (
    <SettingsGroup title={words.title}>
      <SettingRow name={words.switchName} hint={words.switchHint}>
        <Switch
          on={on}
          label={words.switchName}
          onChange={(next) => useDiscord.getState().setOn(next)}
        />
      </SettingRow>
      <SettingRow name={words.idName} hint={on && !appId ? words.needsId : words.idHint}>
        <input
          value={draft}
          aria-label={words.idName}
          placeholder={words.idPlaceholder}
          autoComplete="off"
          spellCheck={false}
          inputMode="numeric"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") commit();
          }}
          className={field}
        />
      </SettingRow>
    </SettingsGroup>
  );
}

function ProxyGroup() {
  const t = useT();
  const words = t.connect.proxy;
  const on = useProxy((s) => s.on);
  const status = useProxy((s) => s.status);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const run = async (job: () => Promise<string | null>) => {
    setBusy(true);
    setNote(null);
    try {
      setNote(await job());
    } catch (error) {
      setNote(words.failed(ApiError.from(error).message));
    } finally {
      setBusy(false);
    }
  };

  const save = (address: string) =>
    run(async () => {
      useProxy.getState().set(await proxySave(address));
      setDraft("");
      return null;
    });

  return (
    <SettingsGroup title={words.title}>
      <SettingRow name={words.title} hint={words.about} />
      <SettingRow name={words.switchName} hint={words.switchHint}>
        <Switch
          on={on}
          label={words.switchName}
          onChange={(next) => useProxy.getState().setOn(next)}
        />
      </SettingRow>
      <SettingRow
        name={words.addressName}
        hint={note ?? (status?.shown ? words.addressSaved(status.shown) : words.addressNone)}
      >
        <input
          type="password"
          value={draft}
          aria-label={words.addressName}
          placeholder={status?.configured ? (status.shown ?? words.placeholder) : words.placeholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter" && draft.trim()) void save(draft);
          }}
          className={field}
        />
        <button
          type="button"
          disabled={busy || !draft.trim()}
          onClick={() => void save(draft)}
          className={actionPill}
        >
          {words.save}
        </button>
        {status?.configured && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await proxyTest();
                  return words.works;
                })
              }
              className={actionPill}
            >
              {busy ? words.testing : words.test}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void save("")}
              className={actionPill}
            >
              {words.forget}
            </button>
          </>
        )}
      </SettingRow>
      {on && status?.configured && <SettingRow name={words.listNote} />}
    </SettingsGroup>
  );
}
