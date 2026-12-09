import { Download, KeyRound, PlugZap, Trash2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
  type AiCheck,
  type AiConfig,
  type AiModelPrice,
  type AiOutcome,
  type AiTask,
  type AiView,
  checkAi,
  forgetAi,
  pullAiModel,
  saveAiSettings,
  setAiKey,
} from "@/api/ai";
import { isAndroidApp } from "@/api/app";
import { useDescriptions } from "@/features/ai/describe";
import { useAiNames } from "@/features/ai/names";
import { type AiProvider, CLOUD, choose, HERE, isLocal, providerOf } from "@/features/ai/providers";
import { ensureAi, useAi } from "@/features/ai/store";
import { usePlayer } from "@/features/player/store";
import { actionPill, Choice, SettingRow, SettingsGroup } from "@/features/settings/parts";
import { useT } from "@/i18n";
import { Switch } from "@/ui/Switch";

// «Нейросеть» in the settings: who answers (off; on this computer: Ollama,
// LM Studio, llama.cpp; in the cloud: the known services, Anthropic or an
// address typed in), the model (for Ollama, downloaded right here), the key
// (each provider its own, in the system keychain, never shown back),
// «Проверить» with the models found, what each job sends and a switch for
// each, the monthly cap and what was spent. Every change is saved at once; a
// text field saves when you leave it or press Enter.

const TASKS: readonly AiTask[] = ["words", "names", "describe", "transcribe"];

/** Small models worth downloading into Ollama for these short jobs. */
const OLLAMA_PICKS: readonly { id: string; name: string }[] = [
  { id: "qwen3:4b", name: "Qwen 3 · 4B" },
  { id: "qwen3:8b", name: "Qwen 3 · 8B" },
  { id: "gemma3:4b", name: "Gemma 3 · 4B" },
  { id: "llama3.2", name: "Llama 3.2 · 3B" },
];

/** The price a model is known to cost, as the config's prices; `null`: not known. */
function knownPrice(
  config: AiConfig,
  prices: readonly AiModelPrice[],
  model: string,
): AiConfig["prices"] | null {
  const one = prices.find((price) => price.id === model);
  if (!one || (one.inputPerMillion === null && one.outputPerMillion === null)) return null;
  return {
    ...config.prices,
    inputPerMillion: one.inputPerMillion ?? config.prices.inputPerMillion,
    outputPerMillion: one.outputPerMillion ?? config.prices.outputPerMillion,
  };
}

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
  const provider = providerOf(config);
  const local = isLocal(provider);
  const listId = useId();
  const [models, setModels] = useState<string[]>([]);
  const [prices, setPrices] = useState<AiModelPrice[]>([]);

  const save = (patch: Partial<AiConfig>) => {
    saveAiSettings({ ...config, ...patch })
      .then((saved) => useAi.getState().set(saved))
      .catch(() => usePlayer.getState().say(words.saveFailed));
  };
  /** A model chosen, with its price when the provider said it. */
  const pick = (model: string, known: readonly AiModelPrice[] = prices) => {
    const price = local ? null : knownPrice(config, known, model);
    save(price ? { model, prices: price } : { model });
  };
  const switchTo = (id: AiProvider) => {
    if (id === provider) return;
    setModels([]);
    setPrices([]);
    // A new provider starts from its own address, model and key.
    save(choose(id));
  };
  const group = (title: string | null, ids: readonly AiProvider[]) => (
    <div className="flex flex-col gap-1.5">
      {title && <span className="font-bold text-[12.5px] text-fg-faint">{title}</span>}
      <Choice
        label={title ?? words.provider}
        value={ids.includes(provider) ? provider : null}
        options={ids.map((id) => ({ id, name: words.providers[id] }))}
        onChange={switchTo}
      />
    </div>
  );

  return (
    <>
      <SettingsGroup title={words.title}>
        <SettingRow
          name={words.provider}
          hint={
            <>
              {isAndroidApp() ? words.leadPhone : words.lead}
              <span className="mt-1.5 block text-fg-muted">
                {provider === "off" ? words.offHint : words.providerHints[provider]}
              </span>
            </>
          }
          below
        >
          {/* A phone runs no model of its own: there only «off» and the cloud. */}
          {isAndroidApp() ? (
            group(null, ["off", ...CLOUD])
          ) : (
            <div className="flex flex-col gap-3">
              {group(words.groupHere, HERE)}
              {group(words.groupCloud, CLOUD)}
            </div>
          )}
        </SettingRow>
        {(kind === "ollama" || local || provider === "openai") && (
          <SettingRow name={words.address}>
            <SavedField
              value={config.baseUrl}
              label={words.address}
              onSave={(baseUrl) => save({ baseUrl })}
            />
          </SettingRow>
        )}
        {config.service === "yandex" && (
          <SettingRow name={words.folder} hint={words.folderHint}>
            <SavedField
              value={config.folder}
              label={words.folder}
              onSave={(folder) => save({ folder })}
            />
          </SettingRow>
        )}
        {kind && (
          <SettingRow name={words.model} hint={words.modelHint}>
            <SavedField value={config.model} label={words.model} list={listId} onSave={pick} />
            <datalist id={listId}>
              {models.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          </SettingRow>
        )}
        {kind === "ollama" && (
          <PullRow
            current={config.model}
            installed={models}
            onPulled={(model) => {
              setModels((known) => (known.includes(model) ? known : [...known, model]));
              save({ model });
            }}
          />
        )}
        {kind === "openai" && view.transcribes && (
          <SettingRow name={words.transcribeModel}>
            <SavedField
              value={config.transcribeModel}
              label={words.transcribeModel}
              onSave={(transcribeModel) => save({ transcribeModel })}
            />
          </SettingRow>
        )}
        {view.takesKey && !local && <KeyRow view={view} />}
        {kind && (
          <CheckRow
            view={view}
            onFound={(found, foundPrices) => {
              setModels(found);
              setPrices(foundPrices);
              // A price the provider says beats one typed in long ago.
              const price = local ? null : knownPrice(config, foundPrices, config.model);
              if (
                price &&
                (price.inputPerMillion !== config.prices.inputPerMillion ||
                  price.outputPerMillion !== config.prices.outputPerMillion)
              )
                save({ prices: price });
            }}
            onPick={(model) => pick(model)}
          />
        )}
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
                    <span className="mt-0.5 block">
                      {deaf ? words.cantHear(words.providers[provider]) : one.when}
                    </span>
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

/** «Скачать модель»: a few small models, or the one typed in, pulled into Ollama with a percent. */
function PullRow({
  current,
  installed,
  onPulled,
}: {
  current: string;
  installed: readonly string[];
  onPulled: (model: string) => void;
}) {
  const t = useT();
  const words = t.ai.settings;
  const [pulling, setPulling] = useState<{ model: string; percent: number | null } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const has = (model: string) =>
    installed.some((name) => name === model || name.startsWith(`${model}:`));
  const pull = (model: string) => {
    setSaid(null);
    setPulling({ model, percent: null });
    pullAiModel(model, (step) => {
      if (step.total && step.completed !== null) {
        const percent = Math.min(100, Math.round((step.completed / step.total) * 100));
        setPulling({ model, percent });
      }
    })
      .then((outcome) => {
        if (outcome.status === "ok") {
          setSaid(words.pulled(model));
          onPulled(model);
        } else {
          const why = outcome.detail || t.ai.reasons[outcome.reason];
          setSaid(words.pullFailed(why));
        }
      })
      .catch(() => setSaid(words.pullFailed(t.ai.reasons.network)))
      .finally(() => setPulling(null));
  };
  const picks = OLLAMA_PICKS.some((pick) => pick.id === current)
    ? OLLAMA_PICKS
    : [...OLLAMA_PICKS, { id: current, name: current }];
  return (
    <SettingRow
      name={words.pull}
      hint={pulling ? words.pulling(pulling.model, pulling.percent) : (said ?? words.pullHint)}
      below
    >
      {picks
        .filter((pick) => pick.id.trim())
        .map((pick) => (
          <button
            key={pick.id}
            type="button"
            disabled={pulling !== null}
            onClick={() => pull(pick.id)}
            title={pick.id}
            className={actionPill}
          >
            <Download aria-hidden="true" />
            {pick.name}
            {has(pick.id) && <span className="text-fg-faint">✓</span>}
          </button>
        ))}
    </SettingRow>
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
  const optional = !view.needsKey;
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

function CheckRow({
  view,
  onFound,
  onPick,
}: {
  view: AiView;
  onFound: (models: string[], prices: AiModelPrice[]) => void;
  onPick: (model: string) => void;
}) {
  const t = useT();
  const words = t.ai.settings;
  const [state, setState] = useState<"idle" | "checking" | AiOutcome<AiCheck>>("idle");
  // A changed setup is checked anew.
  // biome-ignore lint/correctness/useExhaustiveDependencies: what was checked is what these say
  useEffect(
    () => setState("idle"),
    [view.config.kind, view.config.service, view.config.baseUrl, view.config.folder, view.hasKey],
  );
  const run = () => {
    setState("checking");
    checkAi()
      .then((outcome) => {
        setState(outcome);
        if (outcome.status === "ok") onFound(outcome.value.models, outcome.value.prices);
      })
      .catch(() => setState({ status: "fallback", reason: "network", detail: "" }));
  };
  const model = view.config.model;
  let said: string | null = null;
  let offered: string[] = [];
  if (state === "checking") said = words.checking;
  else if (state !== "idle") {
    if (state.status === "fallback") said = t.ai.reasons[state.reason];
    else {
      const found = state.value.models.some(
        (name) => name === model || name.startsWith(`${model}:`),
      );
      said = found ? words.checkOk(model) : words.checkNoModel(model);
      offered = state.value.models.filter((name) => name !== model).slice(0, 12);
    }
  }
  return (
    <>
      <SettingRow name={words.check} hint={said ?? undefined}>
        <button type="button" disabled={state === "checking"} onClick={run} className={actionPill}>
          <PlugZap aria-hidden="true" />
          {state === "checking" ? words.checking : words.check}
        </button>
      </SettingRow>
      {offered.length > 0 && (
        <SettingRow name={words.available} hint={words.pickHint} below>
          {offered.map((name) => (
            <button key={name} type="button" onClick={() => onPick(name)} className={actionPill}>
              {name}
            </button>
          ))}
        </SettingRow>
      )}
    </>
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
      {config.kind === "ollama" || isLocal(providerOf(config)) ? (
        <SettingRow name={words.free} />
      ) : (
        <>
          {config.kind === "openai" && (
            <SettingRow
              name={words.prices}
              hint={config.service === "openrouter" ? words.pricesAuto : words.pricesHint}
              below
            >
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
