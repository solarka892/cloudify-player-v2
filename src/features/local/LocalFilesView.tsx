import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { FilePlus2, FolderPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isTauri } from "@/api/app";
import { addLocalFiles, localFiles } from "@/api/localFiles";
import type { Me } from "@/api/types";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { playInOrder, playShuffled, trackText } from "@/features/library/play";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { formatCount, plural } from "@/ui/format";

const TRACKS = ["трек", "трека", "треков"] as const;
const AUDIO = ["mp3", "m4a", "mp4", "aac", "flac", "wav", "ogg"];
export const LOCAL_KEY = ["local-files"] as const;

const quietPill =
  "inline-flex h-9 items-center gap-2 rounded-full bg-white/[0.08] px-4 font-bold text-[13.5px] text-fg transition-colors duration-150 hover:bg-white/[0.14]";

/** Every own file, newest first, as the library shows them. */
export function useLocalFiles() {
  return useQuery({
    queryKey: LOCAL_KEY,
    queryFn: localFiles,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/**
 * «Свои файлы»: music from this computer, never uploaded anywhere — mp3,
 * m4a, flac, wav, ogg, picked or dragged into the window, a folder at a time
 * if you like. They play like any track and are searched like the rest of
 * the library; letting one go never touches the file.
 */
export function LocalFilesView({ me }: { me: Me }) {
  const files = useLocalFiles();
  const client = useQueryClient();
  const tracks = files.data ?? [];
  const start = useRef<HTMLDivElement>(null);
  const { query, onQuery, shown, filtering } = useListFilter(tracks, trackText, start);
  const [dropping, setDropping] = useState(false);
  const source = { kind: "files" } as const;

  const take = async (paths: string[]) => {
    if (paths.length === 0) return;
    const say = usePlayer.getState().say;
    try {
      const result = await addLocalFiles(paths);
      await client.invalidateQueries({ queryKey: LOCAL_KEY });
      const parts = [
        result.added.length > 0
          ? `Добавил ${formatCount(result.added.length)} ${plural(result.added.length, TRACKS)}`
          : null,
        result.already > 0 ? `${formatCount(result.already)} уже были` : null,
        result.unreadable.length > 0
          ? `${formatCount(result.unreadable.length)} не прочитались как музыка`
          : null,
      ].filter(Boolean);
      say(parts.length > 0 ? parts.join(" · ") : "В выбранном не нашлось музыки");
    } catch {
      say("Файлы не добавились: папка приложения не открылась");
    }
  };

  const pick = async (directory: boolean) => {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const chosen = await open({
      multiple: true,
      directory,
      title: directory ? "Папка с музыкой" : "Музыка с компьютера",
      ...(directory ? {} : { filters: [{ name: "Музыка", extensions: AUDIO }] }),
    });
    if (!chosen) return;
    await take(Array.isArray(chosen) ? chosen : [chosen]);
  };

  // Files dragged into the window while this section is open come in too.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `take` only reads stable things
  useEffect(() => {
    if (!isTauri()) return;
    let stop: (() => void) | null = null;
    let alive = true;
    void getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "enter" || event.payload.type === "over") setDropping(true);
        else if (event.payload.type === "leave") setDropping(false);
        else if (event.payload.type === "drop") {
          setDropping(false);
          void take(event.payload.paths);
        }
      })
      .then((unlisten) => {
        if (alive) stop = unlisten;
        else unlisten();
      });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  return (
    <>
      <SectionTop
        me={me}
        shuffle={{
          label: filtering ? "Перемешать найденное" : "Перемешать свои файлы",
          run: () => playShuffled(shown, source),
          disabled: shown.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder="Найти в своих файлах"
        found={foundLine(filtering, shown.length, tracks.length)}
      />
      <div ref={start} />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void pick(false)}
          className={quietPill}
          disabled={!isTauri()}
        >
          <FilePlus2 className="size-4" aria-hidden="true" />
          Добавить файлы…
        </button>
        <button
          type="button"
          onClick={() => void pick(true)}
          className={quietPill}
          disabled={!isTauri()}
        >
          <FolderPlus className="size-4" aria-hidden="true" />
          Добавить папку…
        </button>
        <span className="font-bold text-[13px] text-fg-faint">
          или перетащи файлы в окно · mp3, m4a, flac, wav, ogg · никуда не загружаются
        </span>
      </div>
      {dropping && (
        <div className="mb-6 grid h-28 place-content-center rounded-[22px] border-2 border-glow-1/70 border-dashed bg-glow-1/10 font-extrabold text-[15px]">
          Отпусти — и музыка появится здесь
        </div>
      )}
      <section aria-labelledby="files-wall">
        <SectionTitle
          id="files-wall"
          title="Свои файлы"
          count={
            filtering
              ? `нашлось ${formatCount(shown.length)}`
              : tracks.length > 0
                ? formatCount(tracks.length)
                : null
          }
        />
        {files.error && tracks.length === 0 ? (
          <Held error={files.error} frames={<WallSkeleton />} />
        ) : files.isPending ? (
          <WallSkeleton />
        ) : tracks.length === 0 ? (
          <StageNote text="Здесь будет музыка с этого компьютера: добавь файлы или папку — или просто перетащи их в окно. Они играют как обычные треки и никуда не загружаются." />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label="Свои файлы"
            source={source}
            onPlay={(track) => playInOrder(shown, source, track)}
          />
        )}
      </section>
    </>
  );
}
