import { KeyRound, PlugZap, Trash2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
  type AiCheck,
  type AiConfig,
  type AiKind,
  type AiOutcome,
  type AiTask,
  type AiView,
  checkAi,
  forgetAi,
  saveAiSettings,
  setAiKey,
} from "@/api/ai";
import { useDescriptions } from "@/features/ai/describe";
import { useAiNames } from "@/features/ai/names";
import { ensureAi, useAi } from "@/features/ai/store";
import { usePlayer } from "@/features/player/store";
import { actionPill, Choice, SettingRow, SettingsGroup } from "@/features/settings/parts";
import { useT } from "@/i18n";
import { Switch } from "@/ui/Switch";

// «Нейросеть» in the settings: who answers (off, a local Ollama, an
// OpenAI-compatible service, Anthropic), the model, the key (into the system
// keychain, never shown back), «Проверить», what each job sends and a
// switch for each, the monthly cap and what was spent. Every change is saved
// at once; a text field saves when you leave it or press Enter.

const TASKS: readonly AiTask[] = ["words", "names", "describe", "transcribe"];
const KINDS: readonly AiKind[] = ["ollama", "openai", "anthropic"];

const field =
  "h-9 w-[300px] max-w-full rounded-xl bg-tint/[0.07] px-3 font-bold text-[13.5px] text-fg outline-none placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-glow-1 focus-visible:outline-offset-2 phone:w-full";

/** A text field that saves when left or on Enter, and follows the saved value otherwise. */
function SavedField({
  value,
  label,
  onSave,
  list,
  type = "text",
  className = field,
}: {
  value: string;
  label: string;
  onSave: (value: string) => void;
  list?: string;
  type?: "text" | "number";
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft.trim() !== value) onSave(draft.trim());
  };
  return (
    <input
      type={type}
      value={draft}
      aria-label={label}
      list={list}
      spellCheck={false}
      autoComplete="off"
      inputMode={type === "number" ? "decimal" : undefined}
      min={type === "number" ? 0 : undefined}
      step={type === "number" ? "any" : undefined}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        // The window's own keys (space plays) stay out of a field.
        event.stopPropagation();
        if (event.key === "Enter") commit();
        if (event.key === "Escape") setDraft(value);
      }}
      className={className}
    />
  );
}

const number = (text: string, fallback: number) => {
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

export function AiSettings() {
  const t = useT();
  const words = t.ai.settings;
  const view = useAi((s) => s.view);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void ensureAi().then((read) => setFailed(read === null));
  }, []);

  if (!view) {
    return (
      <SettingsGroup title={words.title}>
        <SettingRow name={words.title} hint={failed ? words.saveFailed : words.loading} />
      </SettingsGroup>
    );
  }
  return <Settings view={view} />;
}

function Settings({ view }: { view: AiView }) {
  const t = useT();
  const words = t.ai.settings;
  const config = view.config;
  const kind = config.kind;
  const listId = useId();
  const [models, setModels] = useState<string[]>([]);

  const save = (patch: Partial<AiConfig>) => {
    saveAiSettings({ ...config, ...patch })
      .then((saved) => useAi.getState().set(saved))
      .catch(() => usePlayer.getState().say(words.saveFailed));
  };

  return (
    <>
      <SettingsGroup title={words.title}>
        <SettingRow
          name={words.provider}
          hint={
            <>
              {words.lead}
              <span className="mt-1.5 block text-fg-muted">
                {kind ? words.kindHints[kind] : words.offHint}
              </span>
            </>
          }
          below
        >
          <Choice
            label={words.provider}
            value={kind ?? "off"}
            options={[
              { id: "off", name: words.off },
              ...KINDS.map((id) => ({ id, name: words.kinds[id] })),
            ]}
            // A new provider starts from its own address and model.
            onChange={(id) => {
              if (id === (kind ?? "off")) return;
              setModels([]);
              save({ kind: id === "off" ? null : id, baseUrl: "", model: "" });
            }}
          />
        </SettingRow>
        {kind && kind !== "anthropic" && (
          <SettingRow name={words.address}>
            <SavedField
              value={config.baseUrl}
              label={words.address}
              onSave={(baseUrl) => save({ baseUrl })}
            />
          </SettingRow>
        )}
        {kind && (
          <SettingRow name={words.model} hint={words.modelHint}>
            <SavedField
              value={config.model}
              label={words.model}
              list={listId}
              onSave={(model) => save({ model })}
            />
            <datalist id={listId}>
              {models.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          </SettingRow>
        )}
        {kind === "openai" && (
          <SettingRow name={words.transcribeModel}>
            <SavedField
              value={config.transcribeModel}
              label={words.transcribeModel}
              onSave={(transcribeModel) => save({ transcribeModel })}
            />
          </SettingRow>
        )}
        {kind && kind !== "ollama" && <KeyRow view={view} />}
        {kind && <CheckRow view={view} onModels={setModels} />}
      </SettingsGroup>

      {kind && (
        <SettingsGroup title={words.sends}>
          <SettingRow
            name={view.staysHere ? words.staysHere : words.sendsWhere(view.host)}
            hint={words.never}
          />
          {TASKS.map((task) => {
            const deaf = task === "transcribe" && !view.transcribes;
            const one = words.tasks[task];
            return (
              <SettingRow
                key={task}
                name={one.name}
                hint={
                  <>
                    {one.sends}
                    <span className="mt-0.5 block">{deaf ? words.cantHear(kind) : one.when}</span>
                  </>
                }
              >
                <Switch
                  on={config.consent[task] && !deaf}
                  label={one.name}
                  disabled={deaf}
                  onChange={(on) => save({ consent: { ...config.consent, [task]: on } })}
                />
              </SettingRow>
            );
          })}
        </SettingsGroup>
      )}

      {kind && <Spending view={view} save={save} />}
    </>
  );
}

function KeyRow({ view }: { view: AiView }) {
  const t = useT();
  const words = t.ai.settings;
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const store = (value: string) => {
    setBusy(true);
    setAiKey(value)
      .then((saved) => {
        useAi.getState().set(saved);
        setKey("");
      })
      .catch(() => usePlayer.getState().say(t.ui.errors.keychain))
      .finally(() => setBusy(false));
  };
  const optional = view.config.kind === "openai";
  return (
    <SettingRow
      name={optional ? `${words.key} · ${words.keyOptional}` : words.key}
      hint={view.hasKey ? words.keySaved : words.keyNone}
    >
      <input
        type="password"
        value={key}
        aria-label={words.key}
        placeholder={words.keyPlaceholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => setKey(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter" && key.trim()) store(key);
        }}
        className={`${field} w-[220px]`}
      />
      <button
        type="button"
        disabled={busy || !key.trim()}
        onClick={() => store(key)}
        className={actionPill}
      >
        <KeyRound aria-hidden="true" />
        {words.saveKey}
      </button>
      {view.hasKey && (
        <button type="button" disabled={busy} onClick={() => store("")} className={actionPill}>
          <Trash2 aria-hidden="true" />
          {words.deleteKey}
        </button>
      )}
    </SettingRow>
  );
}

function CheckRow({ view, onModels }: { view: AiView; onModels: (models: string[]) => void }) {
  const t = useT();
  const words = t.ai.settings;
  const [state, setState] = useState<"idle" | "checking" | AiOutcome<AiCheck>>("idle");
  // A changed setup is checked anew.
  // biome-ignore lint/correctness/useExhaustiveDependencies: what was checked is what these say
  useEffect(
    () => setState("idle"),
    [view.config.kind, view.config.baseUrl, view.config.model, view.hasKey],
  );
  const run = () => {
    setState("checking");
    checkAi()
      .then((outcome) => {
        setState(outcome);
        if (outcome.status === "ok") onModels(outcome.value.models);
      })
      .catch(() => setState({ status: "fallback", reason: "network", detail: "" }));
  };
  let said: string | null = null;
  if (state === "checking") said = words.checking;
  else if (state !== "idle") {
    if (state.status === "fallback") said = t.ai.reasons[state.reason];
    else if (state.value.modelFound) said = words.checkOk(view.config.model);
    else {
      const some = state.value.models.slice(0, 8).join(", ");
      said = `${words.checkNoModel(view.config.model)}${some ? ` ${words.available} ${some}` : ""}`;
    }
  }
  return (
    <SettingRow name={words.check} hint={said ?? undefined}>
      <button type="button" disabled={state === "checking"} onClick={run} className={actionPill}>
        <PlugZap aria-hidden="true" />
        {state === "checking" ? words.checking : words.check}
      </button>
    </SettingRow>
  );
}

function Spending({ view, save }: { view: AiView; save: (patch: Partial<AiConfig>) => void }) {
  const t = useT();
  const words = t.ai.settings;
  const { config, usage } = view;
  const [kept, setKept] = useState(view.kept);
  useEffect(() => setKept(view.kept), [view.kept]);
  const priceField = `${field} w-[96px]`;
  const reached = view.paid && usage.costUsd >= config.capUsd;
  return (
    <SettingsGroup title={words.spending}>
      {config.kind === "ollama" ? (
        <SettingRow name={words.free} />
      ) : (
        <>
          {config.kind === "openai" && (
            <SettingRow name={words.prices} hint={words.pricesHint} below>
              {(
                [
                  ["inputPerMillion", words.priceInput],
                  ["outputPerMillion", words.priceOutput],
                  ["audioPerMinute", words.priceAudio],
                ] as const
              ).map(([id, label]) => (
                <span
                  key={id}
                  className="flex items-center gap-2 font-bold text-[13px] text-fg-muted"
                >
                  <SavedField
                    type="number"
                    value={String(config.prices[id])}
                    label={label}
                    className={priceField}
                    onSave={(text) =>
                      save({ prices: { ...config.prices, [id]: number(text, config.prices[id]) } })
                    }
                  />
                  {label}
                </span>
              ))}
            </SettingRow>
          )}
          {view.paid ? (
            <SettingRow
              name={words.cap}
              hint={
                <>
                  {words.spent(usage.costUsd, config.capUsd)}
                  <span className="mt-0.5 block">
                    {words.usage(usage.requests, usage.inputTokens + usage.outputTokens)}
                  </span>
                  {reached && (
                    <span className="mt-0.5 block text-fg-muted">{words.capReached}</span>
                  )}
                </>
              }
            >
              <SavedField
                type="number"
                value={String(config.capUsd)}
                label={words.cap}
                className={priceField}
                onSave={(text) => save({ capUsd: number(text, config.capUsd) })}
              />
            </SettingRow>
          ) : (
            <SettingRow name={words.freeServer} />
          )}
        </>
      )}
      <SettingRow name={words.kept(kept)}>
        <button
          type="button"
          disabled={kept === 0}
          onClick={() =>
            void forgetAi().then(() => {
              setKept(0);
              useAiNames.getState().clear();
              useDescriptions.getState().clear();
              usePlayer.getState().say(words.forgotten);
            })
          }
          className={actionPill}
        >
          <Trash2 aria-hidden="true" />
          {words.forget}
        </button>
      </SettingRow>
    </SettingsGroup>
  );
}
