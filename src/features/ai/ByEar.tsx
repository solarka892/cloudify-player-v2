import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, MicVocal, Settings2 } from "lucide-react";
import { useEffect } from "react";
import { aiTranscribe, aiTranscript, type Transcript } from "@/api/ai";
import type { Track } from "@/api/types";
import { openAiSettings } from "@/features/ai/open";
import { providerOf } from "@/features/ai/providers";
import { aiReady, ensureAi, useAi } from "@/features/ai/store";
import { plainLines } from "@/features/lyrics/lrc";
import { useT } from "@/i18n";

// «Распознать по звуку»: when LRCLIB has no words, a model that hears audio
// (an OpenAI-compatible service's `/audio/transcriptions`, a whisper model)
// can write them down — only on a press, sending only this track's audio.
// What it heard is kept on this computer and always marked as a machine's.
// Without such a model the sheet says how to get one, honestly.

const pill =
  "mt-4 inline-flex h-9 items-center gap-2 rounded-full bg-pill px-4 font-extrabold text-[14px] text-ink transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] disabled:cursor-default disabled:opacity-60 disabled:hover:scale-100 [&_svg]:size-4";
const quietPill =
  "mt-4 inline-flex h-8 items-center gap-1.5 rounded-full bg-tint/[0.08] px-3.5 font-extrabold text-[13px] text-fg transition-colors hover:bg-tint/[0.14] [&_svg]:size-4";

/** The lyrics sheet's «нет текста» state, with the way to words by ear. */
export function ByEar({ track, none }: { track: Track; none: { title: string; text: string } }) {
  const t = useT();
  const words = t.ai.byEar;
  const view = useAi((s) => s.view);
  const client = useQueryClient();
  useEffect(() => {
    void ensureAi();
  }, []);

  const kept = useQuery({
    queryKey: ["ai-transcript", track.id],
    queryFn: () => aiTranscript(track.id),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const listen = useMutation({
    mutationFn: () => aiTranscribe(track.id, track.fullDurationMs / 1000),
    onSuccess: (outcome) => {
      if (outcome.status === "ok")
        client.setQueryData<Transcript | null>(["ai-transcript", track.id], outcome.value);
    },
  });

  const transcript = kept.data ?? null;
  const ready = aiReady(view, "transcribe");
  const working = listen.isPending;
  const failed =
    listen.data?.status === "fallback"
      ? t.ai.reasons[listen.data.reason]
      : listen.isError
        ? t.ai.reasons.network
        : null;

  if (transcript && !working) {
    const lines = plainLines(transcript.text);
    return (
      <div className="lyrics-fade flex-1 overflow-y-auto overscroll-contain px-5 pt-2 pb-10">
        <p className="mb-3 flex items-center gap-1.5 font-bold text-[12px] text-fg-faint">
          <AudioLines className="size-3.5 shrink-0" aria-hidden="true" />
          {words.mark}
        </p>
        {transcript.text.trim() === "" ? (
          <p className="font-bold text-[14px] text-fg-muted">{words.empty}</p>
        ) : (
          lines
            .map((text, place) => ({ id: `${place}:${text}`, text }))
            .map(({ id, text: line }) => (
              <p
                key={id}
                className={`font-bold text-[16px] leading-[1.55] ${line ? "text-fg" : "h-4"}`}
              >
                {line}
              </p>
            ))
        )}
        {ready && (
          <button type="button" onClick={() => listen.mutate()} className={quietPill}>
            <AudioLines aria-hidden="true" />
            {words.again}
          </button>
        )}
      </div>
    );
  }

  const kind = view?.config.kind ?? null;
  let note: string;
  let action: "listen" | "settings" | null = null;
  if (working) note = words.working;
  else if (ready) {
    note = failed ? words.failed(failed) : words.sends(view?.host ?? "");
    action = "listen";
  } else if (!kind) {
    note = words.howOn;
    action = "settings";
  } else if (!view?.transcribes) {
    note = t.ai.settings.cantHear(t.ai.settings.providers[view ? providerOf(view.config) : kind]);
  } else {
    note = words.allow;
    action = "settings";
  }

  return (
    <div className="grid flex-1 place-content-center px-8 pb-10 text-center">
      <MicVocal className="mx-auto mb-3 size-7 text-fg-faint" aria-hidden="true" />
      <b className="block font-extrabold text-[15px]">{none.title}</b>
      <p className="mt-1.5 max-w-[34ch] font-semibold text-[13.5px] text-fg-muted leading-snug">
        {none.text}
      </p>
      <p className="mx-auto mt-4 max-w-[34ch] font-semibold text-[12.5px] text-fg-faint leading-snug">
        {note}
      </p>
      {action === "listen" && (
        <button
          type="button"
          disabled={working}
          onClick={() => listen.mutate()}
          className={`${pill} mx-auto`}
        >
          <AudioLines aria-hidden="true" />
          {words.button}
        </button>
      )}
      {action === "settings" && (
        <button type="button" onClick={openAiSettings} className={`${quietPill} mx-auto`}>
          <Settings2 aria-hidden="true" />
          {t.ai.settings.title}
        </button>
      )}
    </div>
  );
}
