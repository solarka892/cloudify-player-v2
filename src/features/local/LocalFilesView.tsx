import { useQueryClient } from "@tanstack/react-query";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { FilePlus2, FolderPlus, Shuffle } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { isMobileApp, isTauri } from "@/api/app";
import { addLocalFiles, pickFiles } from "@/api/localFiles";
import type { Me, Track } from "@/api/types";
import { CoverWall, WallSkeleton } from "@/features/library/CoverWall";
import { playInOrder, playShuffled } from "@/features/library/play";
import { SortButton } from "@/features/library/SortButton";
import {
  FilterField,
  foundLine,
  NoMatch,
  primaryButton,
  StageActions,
  StageNote,
} from "@/features/library/Stage";
import { TRACK_SORTS, useSort, useSortedTracks } from "@/features/library/sort";
import { useListFilter } from "@/features/library/useListFilter";
import { SectionTitle, SectionTop } from "@/features/library/views/actions";
import { albumOf, artistOf, groupTracks, type LocalLayout } from "@/features/local/group";
import { useLocalLikes } from "@/features/local/likes";
import { LOCAL_KEY, useLocalFiles, useLocalSummary } from "@/features/local/queries";
import { useLocalPrefs } from "@/features/local/store";
import { usePlayer } from "@/features/player/store";
import { Held } from "@/features/problems/Held";
import { tr, useT } from "@/i18n";
import { formatBytes, formatCount } from "@/ui/format";
import { Switch } from "@/ui/Switch";

export { LOCAL_KEY, useLocalFiles } from "@/features/local/queries";

const AUDIO = ["mp3", "m4a", "mp4", "aac", "flac", "wav", "ogg"];

/** A control on the light: smoke with the inner rim; the chosen one white. */
export const smokeChip =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-[var(--color-smoke)] px-[15px] font-bold text-[13.5px] text-tint/90 shadow-[inset_0_0_0_1px_var(--color-rim)] backdrop-blur-[6px] transition-colors duration-150 hover:text-fg disabled:opacity-40 aria-pressed:bg-pill aria-pressed:text-ink aria-pressed:shadow-none";

/** One empty list, so the sorted list is not worked out again on every render. */
const NO_FILES: Track[] = [];

/** What the filter reads in an own file: its title, artist and album. */
function ownText(track: Track): string {
  return `${track.title} ${artistOf(track)} ${albumOf(track)}`;
}

/**
 * The person's own files: music from this computer, never uploaded anywhere —
 * mp3, m4a, flac, wav, ogg, picked or dragged into the window, a folder at a
 * time if you like. New files are copied into the app's own folder unless
 * that is switched off, so they keep playing when the original moves. The
 * «Мои файлы» tab shows this on its own (`place="tab"`); the library's
 * section of the same name shows it under its chips.
 */
export function LocalFilesView({ me, place }: { me: Me; place: "tab" | "library" }) {
  const t = useT();
  const words = t.local;
  const files = useLocalFiles();
  const summary = useLocalSummary();
  const client = useQueryClient();
  const tracks = files.data ?? NO_FILES;
  const start = useRef<HTMLDivElement>(null);
  const order = useSort("files", TRACK_SORTS);
  const sorted = useSortedTracks(tracks, order.sort);
  const { query, onQuery, shown: matched, filtering } = useListFilter(sorted, ownText, start);
  const likedIds = useLocalLikes((s) => s.ids);
  const [layout, setLayout] = useState<LocalLayout>("all");
  const shown = useMemo(
    () => (layout === "liked" ? matched.filter((track) => likedIds.has(track.id)) : matched),
    [matched, layout, likedIds],
  );
  const [dropping, setDropping] = useState(false);
  // On Android files come only through the system's picker: no folders, no dragging, always copied in.
  const android = isMobileApp();
  const copy = useLocalPrefs((s) => s.copy);
  const source = { kind: "files" } as const;
  const groups = useMemo(
    () => (layout === "all" || layout === "liked" ? null : groupTracks(shown, layout)),
    [shown, layout],
  );

  // Also what the drop listener (set up once) calls: the words and the switch are read when the files come in.
  const take = async (paths: string[]) => {
    if (paths.length === 0) return;
    const say = usePlayer.getState().say;
    try {
      // On Android the picked files are passing copies in the cache: the app must keep its own.
      const copyIn = android || useLocalPrefs.getState().copy;
      const result = await addLocalFiles(paths, copyIn);
      await client.invalidateQueries({ queryKey: LOCAL_KEY });
      say(
        tr().local.added(
          result.added.length,
          result.already,
          result.unreadable.length,
          result.uncopied,
        ),
      );
    } catch {
      say(tr().local.failed);
    }
  };

  const pick = async (directory: boolean) => {
    if (android) {
      try {
        await take(await pickFiles("audio", true));
      } catch {
        usePlayer.getState().say(tr().local.failed);
      }
      return;
    }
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

  // Files dragged into the window while this page is open come in too.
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

  const shuffle = {
    label: filtering ? t.library.shuffle.found : words.shuffle,
    run: () => playShuffled(shown, source),
    disabled: shown.length === 0,
  };
  const found = foundLine(filtering, shown.length, tracks.length);
  const room = summary.data;

  return (
    <>
      {place === "library" ? (
        <SectionTop
          me={me}
          shuffle={shuffle}
          query={query}
          onQuery={onQuery}
          placeholder={words.find}
          found={found}
          sort={<SortButton {...order} />}
        />
      ) : (
        <StageActions>
          <button
            type="button"
            disabled={shuffle.disabled}
            onClick={shuffle.run}
            className={`${primaryButton} phone:w-[var(--round)] phone:justify-center phone:p-0`}
          >
            <Shuffle className="size-5" aria-hidden="true" />
            <span className="phone:sr-only">{shuffle.label}</span>
          </button>
          <FilterField value={query} onChange={onQuery} placeholder={words.find} found={found} />
          <SortButton {...order} />
        </StageActions>
      )}
      <div ref={start} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void pick(false)}
          className={smokeChip}
          disabled={!isTauri()}
        >
          <FilePlus2 className="size-4" aria-hidden="true" />
          {words.addFiles}
        </button>
        {!android && (
          <button
            type="button"
            onClick={() => void pick(true)}
            className={smokeChip}
            disabled={!isTauri()}
          >
            <FolderPlus className="size-4" aria-hidden="true" />
            {words.addFolder}
          </button>
        )}
        {!android && <span className="font-bold text-[13px] text-fg-faint">{words.hint}</span>}
      </div>
      {!android && (
        <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Switch
            on={copy}
            label={words.copy.label}
            onChange={(on) => useLocalPrefs.getState().setCopy(on)}
          />
          <span className="font-extrabold text-[14px]">{words.copy.label}</span>
          <span className="basis-full pl-[50px] font-bold text-[12.5px] text-fg-faint leading-snug phone:pl-0">
            {copy ? words.copy.on : words.copy.off}
          </span>
        </div>
      )}
      {dropping && (
        <div className="mb-6 grid h-28 place-content-center rounded-[22px] border-2 border-glow-1/70 border-dashed bg-glow-1/10 font-extrabold text-[15px]">
          {words.drop}
        </div>
      )}
      <section aria-labelledby="files-wall">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          {/* On its own tab the page's word already says it: a phone keeps it for screen readers only. */}
          <div className={place === "tab" ? "phone:sr-only" : "contents"}>
            <SectionTitle
              id="files-wall"
              title={words.title}
              count={
                filtering
                  ? t.library.wall.found(shown.length)
                  : tracks.length > 0
                    ? formatCount(tracks.length)
                    : null
              }
            />
          </div>
          {tracks.length > 0 && (
            // biome-ignore lint/a11y/useSemanticElements: a row of pressed chips, not a form's fieldset
            <div role="group" aria-label={words.view.label} className="mb-[18px] flex gap-2">
              {(["all", "liked", "albums", "artists"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={layout === id}
                  onClick={() => setLayout(id)}
                  className={smokeChip}
                >
                  {words.view[id]}
                </button>
              ))}
            </div>
          )}
        </div>
        {room && room.count > 0 && (
          <p className="-mt-2.5 mb-[18px] font-bold text-[12.5px] text-fg-faint tabular-nums">
            {words.room(room.count, room.copies, formatBytes(room.copyBytes))}
          </p>
        )}
        {files.error && tracks.length === 0 ? (
          <Held error={files.error} frames={<WallSkeleton />} />
        ) : files.isPending ? (
          <WallSkeleton />
        ) : tracks.length === 0 ? (
          <StageNote text={words.empty} />
        ) : shown.length === 0 && layout === "liked" && !filtering ? (
          <StageNote text={words.noLiked} />
        ) : shown.length === 0 ? (
          <NoMatch query={query} />
        ) : groups ? (
          groups.map((group, at) => (
            <Group
              key={group.name || "-"}
              id={`files-group-${at}`}
              title={group.name || (layout === "albums" ? words.noAlbum : words.ownFile)}
              count={formatCount(group.tracks.length)}
            >
              <CoverWall
                tracks={group.tracks}
                label={group.name || words.title}
                source={source}
                onPlay={(track) => playInOrder(group.tracks, source, track)}
              />
            </Group>
          ))
        ) : (
          <CoverWall
            tracks={shown}
            label={words.title}
            source={source}
            onPlay={(track) => playInOrder(shown, source, track)}
          />
        )}
      </section>
    </>
  );
}

function Group({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-8 first:mt-0">
      <h3 id={id} className="mb-3.5 flex items-baseline gap-2.5">
        <span className="truncate font-extrabold text-[16px]">{title}</span>
        <span className="font-bold text-[13px] text-fg-faint tabular-nums">{count}</span>
      </h3>
      {children}
    </section>
  );
}
