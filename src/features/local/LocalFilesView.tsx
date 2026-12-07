import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { FilePlus2, FolderPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isTauri } from "@/api/app";
import { addLocalFiles, localFiles } from "@/api/localFiles";
import type { Me, Track } from "@/api/types";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { playInOrder, playShuffled, trackText } from "@/features/library/play";
import { SortButton } from "@/features/library/SortButton";
import { foundLine, NoMatch, StageNote } from "@/features/library/Stage";
import { TRACK_SORTS, useSort, useSortedTracks } from "@/features/library/sort";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { tr, useT } from "@/i18n";
import { formatCount } from "@/ui/format";

const AUDIO = ["mp3", "m4a", "mp4", "aac", "flac", "wav", "ogg"];
export const LOCAL_KEY = ["local-files"] as const;

const quietPill =
  "inline-flex h-9 items-center gap-2 rounded-full bg-tint/[0.08] px-4 font-bold text-[13.5px] text-fg transition-colors duration-150 hover:bg-tint/[0.14]";

/** Every own file, newest first, as the library shows them. */
/** One empty list, so the sorted list is not worked out again on every render. */
const NO_FILES: Track[] = [];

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
  const t = useT();
  const words = t.local;
  const files = useLocalFiles();
  const client = useQueryClient();
  const tracks = files.data ?? NO_FILES;
  const start = useRef<HTMLDivElement>(null);
  const order = useSort("files", TRACK_SORTS);
  const sorted = useSortedTracks(tracks, order.sort);
  const { query, onQuery, shown, filtering } = useListFilter(sorted, trackText, start);
  const [dropping, setDropping] = useState(false);
  const source = { kind: "files" } as const;

  // Also what the drop listener (set up once) calls: the words are read when the files come in.
  const take = async (paths: string[]) => {
    if (paths.length === 0) return;
    const say = usePlayer.getState().say;
    try {
      const result = await addLocalFiles(paths);
      await client.invalidateQueries({ queryKey: LOCAL_KEY });
      say(tr().local.added(result.added.length, result.already, result.unreadable.length));
    } catch {
      say(tr().local.failed);
    }
  };

  const pick = async (directory: boolean) => {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const chosen = await open({
      multiple: true,
      directory,
      title: directory ? words.dialog.folder : words.dialog.files,
      ...(directory ? {} : { filters: [{ name: words.dialog.filter, extensions: AUDIO }] }),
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
          label: filtering ? t.library.shuffle.found : words.shuffle,
          run: () => playShuffled(shown, source),
          disabled: shown.length === 0,
        }}
        query={query}
        onQuery={onQuery}
        placeholder={words.find}
        found={foundLine(filtering, shown.length, tracks.length)}
        sort={<SortButton {...order} />}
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
          {words.addFiles}
        </button>
        <button
          type="button"
          onClick={() => void pick(true)}
          className={quietPill}
          disabled={!isTauri()}
        >
          <FolderPlus className="size-4" aria-hidden="true" />
          {words.addFolder}
        </button>
        <span className="font-bold text-[13px] text-fg-faint">{words.hint}</span>
      </div>
      {dropping && (
        <div className="mb-6 grid h-28 place-content-center rounded-[22px] border-2 border-glow-1/70 border-dashed bg-glow-1/10 font-extrabold text-[15px]">
          {words.drop}
        </div>
      )}
      <section aria-labelledby="files-wall">
        <SectionTitle
          id="files-wall"
          title={t.library.sections.files}
          count={
            filtering
              ? t.library.wall.found(shown.length)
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
          <StageNote text={words.empty} />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : (
          <CoverWall
            tracks={shown}
            label={t.library.sections.files}
            source={source}
            onPlay={(track) => playInOrder(shown, source, track)}
          />
        )}
      </section>
    </>
  );
}
