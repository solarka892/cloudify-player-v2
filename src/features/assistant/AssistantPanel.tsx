import { ArrowUp, Check, CircleAlert, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Track } from "@/api/types";
import type { Action, Card } from "@/features/assistant/run";
import { dismiss, type Message, useAssistant } from "@/features/assistant/store";
import { useT } from "@/i18n";
import { Presence } from "@/ui/presence";

// «Помощник»: a conversation at the window's right edge. Write what you want
// in your own words — what to play and how it should feel, what to do with
// your likes and playlists, where to go, what to switch — and it is done step
// by step, each step a line in the answer. Anything that cannot simply be
// taken back waits for your «Да».

export function AssistantPanel() {
  const open = useAssistant((s) => s.open);
  // ⌘J / Ctrl+J opens and closes it from anywhere in the window.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.code === "KeyJ" && !event.altKey) {
        event.preventDefault();
        useAssistant.getState().show();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <Presence show={open}>
      <Panel />
    </Presence>
  );
}

function Panel() {
  const t = useT();
  const w = t.assistant;
  const messages = useAssistant((s) => s.messages);
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const busy = messages.some((one) => one.busy);
  const close = () => useAssistant.getState().show(false);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);

  // The newest answer in view, as it grows.
  const last = messages.at(-1);
  useEffect(() => {
    const node = list.current;
    if (node && last) node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [last]);

  const send = (said: string) => {
    if (!said.trim() || busy) return;
    setText("");
    void useAssistant.getState().ask(said);
  };

  return (
    <section
      role="dialog"
      aria-labelledby="assistant-title"
      data-assistant=""
      onKeyDown={(event) => {
        // The window's own keys (space plays) stay out of the conversation.
        event.stopPropagation();
        if (event.key === "Escape") close();
      }}
      className="sheet-up fixed right-4 bottom-[96px] z-[46] flex h-[min(640px,calc(100vh-84px-96px))] w-[420px] flex-col overflow-hidden rounded-[22px] border border-line bg-panel shadow-[0_24px_60px_-20px_var(--color-shadow)] phone:inset-x-2 phone:bottom-[calc(var(--phone-dock)+8px)] phone:h-[calc(100dvh-var(--phone-dock)-var(--phone-top)-16px)] phone:w-auto"
    >
      <header className="flex items-center gap-2 px-5 pt-4 pb-3">
        <Sparkles className="size-4 text-glow-1" aria-hidden="true" />
        <h2
          id="assistant-title"
          className="font-bold font-display text-[18px] leading-none tracking-[-0.02em]"
        >
          {w.title}
        </h2>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => useAssistant.getState().clear()}
            disabled={busy}
            aria-label={w.clear}
            title={w.clear}
            className="ml-auto grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg disabled:opacity-40"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={close}
          aria-label={t.common.close}
          className={`${messages.length > 0 ? "" : "ml-auto "}grid size-8 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg`}
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3">
        {messages.length === 0 ? (
          <Start onPick={send} />
        ) : (
          <ol className="flex flex-col gap-3" aria-live="polite">
            {messages.map((message) => (
              <li key={message.id}>
                <Bubble message={message} />
              </li>
            ))}
          </ol>
        )}
      </div>

      <form
        className="border-line border-t px-3 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <label className="flex items-end gap-2 rounded-[18px] bg-tint/[0.06] py-1.5 pr-1.5 pl-3.5 transition-colors focus-within:bg-tint/[0.1]">
          <span className="sr-only">{w.label}</span>
          <textarea
            ref={input}
            value={text}
            rows={1}
            maxLength={600}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send(text);
              }
            }}
            placeholder={w.placeholder}
            spellCheck={false}
            className="max-h-28 min-h-[30px] flex-1 resize-none bg-transparent py-1 font-bold text-[14px] text-fg leading-snug caret-glow-1 outline-none [field-sizing:content] placeholder:text-tint/55"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            aria-label={w.send}
            title={w.send}
            className="grid size-8 shrink-0 place-content-center rounded-full bg-pill text-ink transition-transform duration-150 hover:scale-[1.05] active:scale-[0.95] disabled:opacity-40"
          >
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
        </label>
      </form>
    </section>
  );
}

/** Before the first request: what it can do, as requests to press. */
function Start({ onPick }: { onPick: (text: string) => void }) {
  const w = useT().assistant;
  return (
    <div className="pt-2">
      <p className="font-bold text-[13.5px] text-fg-muted leading-snug">{w.lead}</p>
      <ul className="mt-4 flex flex-col gap-2">
        {w.examples.map((example) => (
          <li key={example}>
            <button
              type="button"
              onClick={() => onPick(example)}
              className="w-full rounded-[14px] bg-tint/[0.05] px-3.5 py-2.5 text-left font-bold text-[13px] text-fg leading-snug transition-colors hover:bg-tint/[0.1]"
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bubble({ message }: { message: Message }) {
  const w = useT().assistant;
  if (message.who === "you") {
    return (
      <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-[16px] rounded-br-[6px] bg-pill px-3.5 py-2 font-bold text-[13.5px] text-ink leading-snug">
        {message.text}
      </p>
    );
  }
  if (message.busy) {
    return (
      <p className="w-fit animate-pulse rounded-[16px] bg-tint/[0.06] px-3.5 py-2 font-bold text-[13.5px] text-fg-muted">
        {w.thinking}
      </p>
    );
  }
  return (
    <div className="flex max-w-[92%] flex-col gap-2">
      {message.text && (
        <p className="w-fit whitespace-pre-wrap rounded-[16px] rounded-bl-[6px] bg-tint/[0.06] px-3.5 py-2 font-bold text-[13.5px] text-fg leading-snug">
          {message.text}
        </p>
      )}
      {message.cards.map((card, i) => (
        // Cards are only ever added or replaced in place: the index is their name.
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <CardView key={i} card={card} message={message.id} index={i} />
      ))}
    </div>
  );
}

const SHOWN = 5;

function Tracks({ tracks }: { tracks: readonly Track[] }) {
  const w = useT().assistant;
  const [all, setAll] = useState(false);
  if (tracks.length === 0) return null;
  const shown = all ? tracks.slice(0, 200) : tracks.slice(0, SHOWN);
  return (
    <div className="mt-2">
      <ul className="flex flex-col gap-1">
        {shown.map((track) => (
          <li key={track.id} className="flex min-w-0 items-center gap-2">
            {track.artworkUrl ? (
              <img
                src={track.artworkUrl}
                alt=""
                loading="lazy"
                className="size-7 shrink-0 rounded-[6px] object-cover"
              />
            ) : (
              <span className="size-7 shrink-0 rounded-[6px] bg-tint/[0.08]" />
            )}
            <span className="min-w-0 truncate font-bold text-[12.5px] text-fg">
              {track.title}
              <span className="text-fg-faint"> · {track.user?.username ?? ""}</span>
            </span>
          </li>
        ))}
      </ul>
      {tracks.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll((on) => !on)}
          className="mt-1.5 font-bold text-[12.5px] text-fg-muted underline-offset-2 hover:text-fg hover:underline"
        >
          {all ? w.fewer : w.more(tracks.length - SHOWN)}
        </button>
      )}
    </div>
  );
}

function Button({
  action,
  message,
  index,
  strong = false,
}: {
  action: Action;
  message: number;
  index: number;
  strong?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => void useAssistant.getState().press(message, index, action)}
      className={
        strong
          ? "rounded-full bg-pill px-3.5 py-1.5 font-extrabold text-[12.5px] text-ink transition-transform hover:scale-[1.03] active:scale-[0.97]"
          : "rounded-full bg-tint/[0.08] px-3.5 py-1.5 font-extrabold text-[12.5px] text-fg transition-colors hover:bg-tint/[0.14]"
      }
    >
      {action.label}
    </button>
  );
}

function CardView({ card, message, index }: { card: Card; message: number; index: number }) {
  const w = useT().assistant;
  const frame = "rounded-[14px] border border-line px-3.5 py-2.5";
  switch (card.kind) {
    case "done":
      return (
        <div className={`${frame} flex items-start gap-2`}>
          <Check className="mt-[3px] size-3.5 shrink-0 text-glow-1" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-[13px] text-fg-muted leading-snug">{card.text}</p>
            {card.undo && (
              <div className="mt-2">
                <Button action={card.undo} message={message} index={index} />
              </div>
            )}
          </div>
        </div>
      );
    case "fail":
      return (
        <div className={`${frame} flex items-start gap-2`}>
          <CircleAlert className="mt-[3px] size-3.5 shrink-0 text-fg-faint" aria-hidden="true" />
          <p className="font-bold text-[13px] text-fg-muted leading-snug">{card.text}</p>
        </div>
      );
    case "list":
      return (
        <div className={frame}>
          <p className="font-bold text-[13px] text-fg leading-snug">{card.text}</p>
          {card.lines && (
            <ol className="mt-2 flex flex-col gap-0.5">
              {card.lines.map((line) => (
                <li key={line} className="font-bold text-[12.5px] text-fg-muted">
                  {line}
                </li>
              ))}
            </ol>
          )}
          <Tracks tracks={card.tracks} />
          {card.play && (
            <div className="mt-2.5">
              <Button action={card.play} message={message} index={index} />
            </div>
          )}
        </div>
      );
    case "ask":
      return (
        <div className={`${frame} bg-tint/[0.04]`}>
          <p className="font-bold text-[13px] text-fg leading-snug">{card.text}</p>
          <Tracks tracks={card.tracks} />
          <div className="mt-2.5 flex gap-2">
            <Button action={card.yes} message={message} index={index} strong />
            <button
              type="button"
              onClick={() => dismiss(message, index)}
              className="rounded-full px-3 py-1.5 font-extrabold text-[12.5px] text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
            >
              {w.cancel}
            </button>
          </div>
        </div>
      );
  }
}

/** The top bar's round that opens the conversation. */
export function AssistantButton() {
  const t = useT();
  const open = useAssistant((s) => s.open);
  return (
    <button
      type="button"
      data-assistant-toggle=""
      onClick={() => useAssistant.getState().show()}
      aria-expanded={open}
      aria-label={t.assistant.open}
      title={t.assistant.openHint}
      className="relative grid size-[38px] shrink-0 place-content-center rounded-full bg-tint/[0.08] text-fg transition-colors duration-150 hover:bg-tint/[0.13] aria-expanded:bg-tint/[0.16]"
    >
      <Sparkles className="size-[18px]" aria-hidden="true" />
    </button>
  );
}
