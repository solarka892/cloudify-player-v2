import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crop, FileMusic, ImageOff, ImagePlus, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { isAndroidApp, isTauri } from "@/api/app";
import { ApiError } from "@/api/invoke";
import {
  editLocalFile,
  localCoverBytes,
  localFileInfo,
  localPicture,
  pickFiles,
} from "@/api/localFiles";
import type { Track } from "@/api/types";
import { CoverCropper, type Cropped } from "@/features/local/CoverCropper";
import { type Draft, draftOf, isChanged, pictureName, yearOk } from "@/features/local/edit";
import { LOCAL_SUMMARY_KEY } from "@/features/local/queries";
import { SoundPart } from "@/features/local/SoundPart";
import { showEdited, useLocalEditor } from "@/features/local/store";
import { usePlayer } from "@/features/player/store";
import { useCuts } from "@/features/sound/cuts";
import { useT } from "@/i18n";
import { Artwork } from "@/ui/Artwork";
import { useCloseOnBack } from "@/ui/backStack";
import { formatBytes } from "@/ui/format";
import { Presence, useLast } from "@/ui/presence";
import { Switch } from "@/ui/Switch";

// «Изменить трек»: an own file's words and cover, from its «…» menu. Saved in
// the app's own data; for an `.mp3` copy also, if asked, in the copy's own
// tags — never in the person's original. A picture goes through a crop step
// first; «Звук» trims, fades and levels how the file plays (never the file).

const PICTURES = ["jpg", "jpeg", "png"];

const field =
  "h-11 w-full rounded-xl bg-tint/[0.07] px-3 font-semibold text-[14.5px] text-fg outline-none placeholder:text-fg-faint focus-visible:outline-2 focus-visible:outline-glow-1 aria-invalid:outline-2 aria-invalid:outline-tint/50";
const label = "mb-1.5 block font-extrabold text-[12.5px] text-fg-faint";
const quietPill =
  "inline-flex h-9 items-center justify-center gap-2 rounded-full bg-tint/10 px-4 font-extrabold text-[13.5px] text-fg transition-colors hover:bg-tint/[0.16] disabled:opacity-45";
const quietText =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-bold text-[13px] text-fg-muted transition-colors hover:bg-tint/[0.06] hover:text-fg disabled:opacity-40 aria-pressed:bg-tint/10 aria-pressed:text-fg";
const whitePill =
  "inline-flex h-10 items-center justify-center rounded-full bg-pill px-5 font-extrabold text-[14px] text-ink transition-opacity disabled:opacity-45";

export function LocalEditor() {
  const open = useLocalEditor((s) => s.track);
  const track = useLast(open);
  return (
    <Presence show={open !== null}>{track && <Sheet key={track.id} track={track} />}</Presence>
  );
}

function Sheet({ track }: { track: Track }) {
  const t = useT();
  const words = t.local.edit;
  const client = useQueryClient();
  const box = useRef<HTMLFormElement>(null);
  const info = useQuery({
    queryKey: ["local-files", "info", track.id],
    queryFn: () => localFileInfo(track.id),
    staleTime: 0,
    gcTime: 0,
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  /** The picture in the crop step; `null` while the fields show. */
  const [cropping, setCropping] = useState<Uint8Array | null>(null);
  /** The picture the last crop was made from, to crop again. */
  const [cropSource, setCropSource] = useState<Uint8Array | null>(null);
  /** The cropped cover, shown until «Сохранить». */
  const [cropped, setCropped] = useState<string | null>(null);
  const croppingNow = useRef(false);
  croppingNow.current = cropping !== null;
  const close = () => useLocalEditor.getState().close();
  useCloseOnBack(true, () => (croppingNow.current ? setCropping(null) : close()));

  useEffect(() => {
    if (info.data && !draft) setDraft(draftOf(info.data));
  }, [info.data, draft]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        // Esc in the crop step goes back to the fields; there, it closes the panel.
        if (croppingNow.current) setCropping(null);
        else useLocalEditor.getState().close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const set = (patch: Partial<Draft>) => setDraft((old) => (old ? { ...old, ...patch } : old));

  const choosePicture = async () => {
    if (isAndroidApp()) {
      try {
        const [picked] = await pickFiles("picture", false);
        if (picked) startCrop(await localPicture(picked));
      } catch {
        usePlayer.getState().say(words.badPicture);
      }
      return;
    }
    const { open } = await import("@tauri-apps/plugin-dialog");
    const chosen = await open({
      multiple: false,
      directory: false,
      title: words.coverDialog,
      filters: [{ name: words.coverFilter, extensions: PICTURES }],
    });
    if (typeof chosen !== "string") return;
    try {
      startCrop(await localPicture(chosen));
    } catch {
      usePlayer.getState().say(words.badPicture);
    }
  };

  const startCrop = (source: Uint8Array) => {
    setCropSource(source);
    setCropping(source);
  };

  /** Crops the cover as it would be now: the picture just cropped, the saved one, or the file's. */
  const cropCurrent = async () => {
    const kind = draft?.cover.kind ?? "keep";
    if (kind === "data" && cropSource) {
      setCropping(cropSource);
      return;
    }
    try {
      startCrop(await localCoverBytes(track.id, kind === "fromFile"));
    } catch {
      usePlayer.getState().say(kind === "fromFile" ? words.noCoverInFile : words.crop.unreadable);
    }
  };

  const cropDone = ({ data, url }: Cropped) => {
    setCropped(url);
    set({ cover: { kind: "data", data } });
    setCropping(null);
  };

  const cropFailed = (unreadable: boolean) => {
    usePlayer.getState().say(unreadable ? words.crop.unreadable : words.crop.failed);
    setCropping(null);
  };

  // A cropped picture's address is let go once another replaces it, or the panel closes.
  useEffect(
    () => () => {
      if (cropped) URL.revokeObjectURL(cropped);
    },
    [cropped],
  );

  const data = info.data;
  const yearBad = draft ? !yearOk(draft.year) : false;
  const canSave = Boolean(draft && data && !saving && !yearBad && isChanged(draft, data));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft || !canSave) return;
    setSaving(true);
    const say = usePlayer.getState().say;
    try {
      const result = await editLocalFile(track.id, { ...draft, year: draft.year.trim() });
      useCuts.getState().set(track.id, draft.sound);
      showEdited(client, result.track);
      void client.invalidateQueries({ queryKey: LOCAL_SUMMARY_KEY });
      say(
        result.noCoverInFile
          ? words.noCoverInFile
          : words.saved(result.track.title, result.written),
      );
      close();
    } catch (error) {
      setSaving(false);
      say(
        (draft.cover.kind === "image" || draft.cover.kind === "data") &&
          error instanceof ApiError &&
          error.kind === "app"
          ? words.badPicture
          : words.failed,
      );
    }
  };

  const cover = draft?.cover ?? { kind: "keep" };
  const coverLine =
    cover.kind === "image"
      ? `${words.coverWill.image}: ${pictureName(cover)}`
      : cover.kind === "data"
        ? words.coverWill.cropped
        : cover.kind === "fromFile"
          ? words.coverWill.fromFile
          : cover.kind === "remove" || !data?.hasCover
            ? words.coverWill.remove
            : null;

  return (
    <form
      ref={box}
      onSubmit={(event) => void save(event)}
      aria-label={words.title}
      className="sheet-rise fixed right-4 bottom-24 z-[46] flex max-h-[min(720px,calc(100vh-180px))] w-[min(460px,calc(100vw-32px))] flex-col rounded-[22px] border border-line bg-panel shadow-[0_18px_40px_-16px_var(--color-shadow)] outline-none phone:inset-x-0 phone:bottom-[var(--phone-dock)] phone:max-h-[calc(100dvh-var(--phone-top)-var(--phone-dock)-8px)] phone:w-auto phone:rounded-b-none phone:border-b-0"
    >
      <header className="flex items-start gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold font-display text-[19px] leading-none tracking-[-0.02em]">
            {cropping ? words.crop.title : words.title}
          </h2>
          {data && (
            <p
              title={data.origin}
              className="mt-2 truncate font-bold text-[12.5px] text-fg-faint leading-snug"
            >
              {data.bytes === null
                ? words.missing
                : data.copied
                  ? words.copiedFrom(data.origin)
                  : words.lies(data.origin)}
              {data.bytes !== null &&
                ` · ${data.format.toUpperCase()} · ${formatBytes(data.bytes)}`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t.common.close}
          className="-mt-1 grid size-8 shrink-0 place-content-center rounded-full text-fg-muted transition-colors hover:bg-tint/[0.08] hover:text-fg"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      {info.isError ? (
        <p className="px-5 pb-6 font-bold text-[13.5px] text-fg-muted">{words.unreadable}</p>
      ) : cropping ? (
        <CoverCropper
          source={cropping}
          onDone={cropDone}
          onCancel={() => setCropping(null)}
          onFailed={cropFailed}
        />
      ) : !draft || !data ? (
        <div aria-hidden="true" className="space-y-3 px-5 pb-6">
          {["a", "b", "c", "d"].map((key) => (
            <span key={key} className="block h-11 rounded-xl bg-tint/[0.05]" />
          ))}
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2">
            <fieldset className="flex items-center gap-4 pb-4">
              <legend className="sr-only">{words.cover}</legend>
              <div className="size-[112px] shrink-0">
                {cover.kind === "keep" ? (
                  <Artwork
                    url={track.artworkUrl}
                    size={300}
                    className="size-[112px] rounded-[14px]"
                  />
                ) : cover.kind === "data" && cropped ? (
                  <img src={cropped} alt="" className="size-[112px] rounded-[14px] object-cover" />
                ) : (
                  <div className="grid size-[112px] place-content-center rounded-[14px] bg-panel-hover text-fg-faint">
                    {cover.kind === "image" ? (
                      <ImagePlus className="size-8" strokeWidth={1.6} aria-hidden="true" />
                    ) : cover.kind === "fromFile" ? (
                      <FileMusic className="size-8" strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <ImageOff className="size-8" strokeWidth={1.6} aria-hidden="true" />
                    )}
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-1">
                <span className="font-extrabold text-[14px]">{words.cover}</span>
                <button
                  type="button"
                  onClick={() => void choosePicture()}
                  disabled={!isTauri()}
                  className={`${quietPill} mt-1`}
                >
                  <ImagePlus className="size-4" aria-hidden="true" />
                  {words.chooseCover}
                </button>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => void cropCurrent()}
                    disabled={
                      !isTauri() ||
                      cover.kind === "remove" ||
                      cover.kind === "image" ||
                      (cover.kind === "keep" && !data.hasCover)
                    }
                    className={quietText}
                  >
                    <Crop className="size-4" aria-hidden="true" />
                    {words.cropCover}
                  </button>
                  <button
                    type="button"
                    aria-pressed={cover.kind === "fromFile"}
                    onClick={() =>
                      set({
                        cover: cover.kind === "fromFile" ? { kind: "keep" } : { kind: "fromFile" },
                      })
                    }
                    className={quietText}
                  >
                    {words.fromFile}
                  </button>
                  <button
                    type="button"
                    aria-pressed={cover.kind === "remove"}
                    disabled={cover.kind === "keep" && !data.hasCover}
                    onClick={() =>
                      set({
                        cover: cover.kind === "remove" ? { kind: "keep" } : { kind: "remove" },
                      })
                    }
                    className={quietText}
                  >
                    {words.removeCover}
                  </button>
                </div>
                {coverLine && (
                  <span className="max-w-full truncate font-bold text-[12.5px] text-fg-faint">
                    {coverLine}
                  </span>
                )}
              </div>
            </fieldset>

            <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-x-3 gap-y-3.5">
              <label className="col-span-2">
                <span className={label}>{words.fields.title}</span>
                <input
                  // biome-ignore lint/a11y/noAutofocus: the panel opens to type
                  autoFocus
                  value={draft.title}
                  onChange={(event) => set({ title: event.target.value })}
                  placeholder={data.title}
                  maxLength={300}
                  className={field}
                />
              </label>
              <label className="col-span-2">
                <span className={label}>{words.fields.artist}</span>
                <input
                  value={draft.artist}
                  onChange={(event) => set({ artist: event.target.value })}
                  placeholder={t.local.ownFile}
                  maxLength={300}
                  className={field}
                />
              </label>
              <label className="col-span-2">
                <span className={label}>{words.fields.album}</span>
                <input
                  value={draft.album}
                  onChange={(event) => set({ album: event.target.value })}
                  maxLength={300}
                  className={field}
                />
              </label>
              <label>
                <span className={label}>{words.fields.genre}</span>
                <input
                  value={draft.genre}
                  onChange={(event) => set({ genre: event.target.value })}
                  maxLength={300}
                  className={field}
                />
              </label>
              <label>
                <span className={label}>{words.fields.year}</span>
                <input
                  value={draft.year}
                  onChange={(event) => set({ year: event.target.value })}
                  inputMode="numeric"
                  maxLength={4}
                  aria-invalid={yearBad || undefined}
                  className={`${field} tabular-nums`}
                />
              </label>
              {yearBad && (
                <p
                  role="alert"
                  className="col-span-2 -mt-1.5 font-bold text-[12.5px] text-fg-muted"
                >
                  {words.yearBad}
                </p>
              )}
            </div>

            <div className="mt-4 rounded-xl bg-tint/[0.05] px-3 py-2.5">
              {data.tagsWritable ? (
                <div className="flex items-center gap-3">
                  <Switch
                    on={draft.writeTags}
                    label={words.writeTags}
                    onChange={(on) => set({ writeTags: on })}
                  />
                  <span className="min-w-0">
                    <b className="block font-extrabold text-[13.5px]">{words.writeTags}</b>
                    <span className="block font-bold text-[12.5px] text-fg-faint leading-snug">
                      {words.writeHint}
                    </span>
                  </span>
                </div>
              ) : (
                <p className="font-bold text-[12.5px] text-fg-faint leading-snug">
                  {data.copied ? words.notWritable(data.format) : words.remembered}
                </p>
              )}
            </div>

            {data.bytes !== null && (
              <SoundPart
                trackId={track.id}
                sound={draft.sound}
                tagSeconds={data.seconds}
                onChange={(sound) => set({ sound })}
              />
            )}
          </div>
          <footer className="flex justify-end gap-2 px-5 pt-3 pb-5">
            <button type="button" onClick={close} className={quietPill}>
              {words.cancel}
            </button>
            <button type="submit" disabled={!canSave} className={whitePill}>
              {words.save}
            </button>
          </footer>
        </>
      )}
    </form>
  );
}
