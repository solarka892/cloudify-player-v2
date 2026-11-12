import { ListMusic, LoaderCircle, Lock, Plus, Search, Users } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import type { Playlist, Track } from "@/api/types";
import { makeFilter } from "@/features/library/filter";
import { useAllPlaylists } from "@/features/library/queries";
import {
  useAddToPlaylist,
  useCreatePlaylist,
  useDeletePlaylist,
  useRenamePlaylist,
} from "@/features/playlists/edits";
import { formatCount, plural } from "@/ui/format";
import { Panel, PanelText, PanelTitle, panelOption } from "@/ui/Panel";

// The panels that change your own playlists: make one, add a track to one,
// rename one, delete one. Each drops from the control that opened it.

const TRACKS = ["трек", "трека", "треков"] as const;

const field =
  "h-10 w-full rounded-xl bg-white/[0.07] px-3 font-semibold text-fg outline-none placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-glow-1";
const whitePill =
  "inline-flex h-9 items-center justify-center gap-2 rounded-full bg-white px-4 font-extrabold text-[13.5px] text-ink transition-opacity disabled:opacity-45";
const quietPill =
  "inline-flex h-9 items-center justify-center rounded-full bg-white/10 px-4 font-extrabold text-[13.5px] text-fg transition-colors hover:bg-white/[0.16]";

const playlistText = (playlist: Playlist) => playlist.title;
/** One of two choices: the chosen one lit like a checked option. */
const choice = `${panelOption} aria-pressed:bg-white/10 aria-pressed:text-fg`;

/** The name and who sees it, then «Создать»: the inside of «Новый плейлист». */
function NewPlaylistForm({
  track,
  onDone,
  onMade,
}: {
  track?: Track | undefined;
  onDone: () => void;
  onMade?: ((playlist: Playlist) => void) | undefined;
}) {
  const [title, setTitle] = useState("");
  const [isPublic, setPublic] = useState(true);
  const create = useCreatePlaylist(onMade);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || create.isPending) return;
    create.mutate({ title, isPublic, track }, { onSettled: onDone });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 px-1.5 pb-1.5">
      <input
        // biome-ignore lint/a11y/noAutofocus: the panel opens to type the name
        autoFocus
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Название"
        aria-label="Название плейлиста"
        maxLength={100}
        className={field}
      />
      <fieldset aria-label="Кто видит плейлист" className="flex flex-col">
        <button
          type="button"
          aria-pressed={isPublic}
          onClick={() => setPublic(true)}
          className={choice}
        >
          <Users className="size-[18px] shrink-0" aria-hidden="true" />
          Видят все
        </button>
        <button
          type="button"
          aria-pressed={!isPublic}
          onClick={() => setPublic(false)}
          className={choice}
        >
          <Lock className="size-[18px] shrink-0" aria-hidden="true" />
          Только я
        </button>
      </fieldset>
      <button type="submit" disabled={!title.trim() || create.isPending} className={whitePill}>
        {create.isPending && (
          <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
        )}
        {track ? "Создать и добавить" : "Создать"}
      </button>
    </form>
  );
}

/** «Новый плейлист», from the library's playlists. */
export function NewPlaylistPanel({
  anchor,
  onClose,
  onMade,
}: {
  anchor: HTMLElement;
  onClose: () => void;
  onMade?: ((playlist: Playlist) => void) | undefined;
}) {
  return (
    <Panel anchor={anchor} label="Новый плейлист" onClose={onClose} width={320}>
      <PanelTitle>Новый плейлист</PanelTitle>
      <PanelText>Появится на SoundCloud у тебя в профиле и здесь.</PanelText>
      <NewPlaylistForm onDone={onClose} onMade={onMade} />
    </Panel>
  );
}

/**
 * «Добавить в плейлист»: your own playlists to put the track in, newest
 * first, or a new one made for it.
 */
export function AddToPlaylistPanel({
  anchor,
  track,
  onClose,
}: {
  anchor: HTMLElement;
  track: Track;
  onClose: () => void;
}) {
  const own = useAllPlaylists();
  const add = useAddToPlaylist();
  const [making, setMaking] = useState(false);
  const [query, setQuery] = useState("");
  const filter = useMemo(() => makeFilter(own.items, playlistText), [own.items]);
  const shown = useMemo(() => filter(query), [filter, query]);

  if (making) {
    return (
      <Panel anchor={anchor} label="Новый плейлист" onClose={onClose} width={320}>
        <PanelTitle>Новый плейлист</PanelTitle>
        <PanelText>С «{track.title}» внутри.</PanelText>
        <NewPlaylistForm track={track} onDone={onClose} />
      </Panel>
    );
  }

  return (
    <Panel anchor={anchor} label="Добавить в плейлист" onClose={onClose} width={320}>
      <PanelTitle>Добавить в плейлист</PanelTitle>
      <button type="button" onClick={() => setMaking(true)} className={panelOption}>
        <Plus className="size-[18px] shrink-0" aria-hidden="true" />
        Новый плейлист…
      </button>
      {own.items.length > 7 && (
        <label className="relative mx-1.5 my-1.5 block shrink-0">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-faint"
            aria-hidden="true"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Найти плейлист"
            aria-label="Найти плейлист"
            className={`${field} pl-9`}
          />
        </label>
      )}
      <div className="min-h-0 overflow-y-auto">
        {own.pending ? (
          <p className="px-3 py-2 font-bold text-[13px] text-fg-faint">Загружаю твои плейлисты…</p>
        ) : own.items.length === 0 ? (
          <p className="px-3 py-2 font-bold text-[13px] text-fg-faint">
            Своих плейлистов пока нет — создай первый.
          </p>
        ) : (
          shown.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              disabled={add.isPending}
              onClick={() => add.mutate({ playlist, track }, { onSettled: onClose })}
              className={panelOption}
            >
              <ListMusic className="size-[18px] shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{playlist.title}</span>
              <span className="shrink-0 font-bold text-[12.5px] text-fg-faint tabular-nums">
                {formatCount(playlist.trackCount)} {plural(playlist.trackCount, TRACKS)}
              </span>
            </button>
          ))
        )}
      </div>
    </Panel>
  );
}

/** A new name for your own playlist. */
export function RenamePanel({
  anchor,
  playlist,
  onClose,
}: {
  anchor: HTMLElement;
  playlist: Playlist;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(playlist.title);
  const rename = useRenamePlaylist();
  const changed = title.trim() !== "" && title.trim() !== playlist.title;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!changed || rename.isPending) return;
    rename.mutate({ playlist, title }, { onSettled: onClose });
  };

  return (
    <Panel anchor={anchor} label="Переименовать" onClose={onClose} width={320}>
      <PanelTitle>Переименовать</PanelTitle>
      <form onSubmit={submit} className="flex flex-col gap-2 px-1.5 pt-1 pb-1.5">
        <input
          // biome-ignore lint/a11y/noAutofocus: the panel opens to type the name
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onFocus={(event) => event.currentTarget.select()}
          aria-label="Название плейлиста"
          maxLength={100}
          className={field}
        />
        <button type="submit" disabled={!changed || rename.isPending} className={whitePill}>
          Сохранить
        </button>
      </form>
    </Panel>
  );
}

/** «Удалить «…»?»: asked once, because it cannot be undone. */
export function DeletePanel({
  anchor,
  playlist,
  onClose,
  onGone,
}: {
  anchor: HTMLElement;
  playlist: Playlist;
  onClose: () => void;
  onGone: () => void;
}) {
  const remove = useDeletePlaylist(onGone);
  return (
    <Panel anchor={anchor} label="Удалить плейлист" onClose={onClose} width={320}>
      <PanelTitle>Удалить «{playlist.title}»?</PanelTitle>
      <PanelText>
        Он исчезнет и здесь, и на SoundCloud, и вернуть его будет нельзя. Сами треки никуда не
        денутся.
      </PanelText>
      <div className="flex gap-2 px-1.5 pb-1.5">
        <button
          type="button"
          disabled={remove.isPending}
          onClick={() => remove.mutate(playlist, { onSettled: onClose })}
          className={`${whitePill} flex-1`}
        >
          {remove.isPending && (
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          )}
          Удалить
        </button>
        <button type="button" onClick={onClose} className={`${quietPill} flex-1`}>
          Отмена
        </button>
      </div>
    </Panel>
  );
}
