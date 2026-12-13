import { useQueryClient } from "@tanstack/react-query";
import { Download, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { type EarStatus, earDownload, earDownloadCancel, earRemove } from "@/api/sound";
import { EAR_STATUS_KEY, useEarStatus, useHeardCount } from "@/features/selection/hearing";
import { actionPill, SettingsGroup, yesPill } from "@/features/settings/parts";
import { useT } from "@/i18n";
import { formatBytes } from "@/ui/format";

// «Слух»: what it is in two sentences, then one thing to do — download the
// small neural network, watch it come and cancel it, try again after a
// failure, or, once it is here, see how much it heard and delete it. The
// section only shows where the build can hear (see `sections.ts`); the
// progress comes by the window-wide `watchEarDownload`.

const line = "font-bold text-[13.5px] leading-snug";

export function HearingSettings() {
  const t = useT();
  const words = t.settings.hearing;
  const client = useQueryClient();
  const status = useEarStatus();
  const heard = useHeardCount();
  const [busy, setBusy] = useState(false);
  const [removeFailed, setRemoveFailed] = useState(false);

  // Asked afresh on opening: a download may have moved on while the page was closed.
  useEffect(() => {
    void client.invalidateQueries({ queryKey: EAR_STATUS_KEY });
  }, [client]);

  const settle = (now: EarStatus) => {
    client.setQueryData(EAR_STATUS_KEY, now);
    void client.invalidateQueries({ queryKey: ["ear"] });
  };
  const start = async () => {
    setRemoveFailed(false);
    try {
      settle(await earDownload());
    } catch {
      // The status says what went wrong, once asked again.
      void client.invalidateQueries({ queryKey: EAR_STATUS_KEY });
    }
  };
  const remove = async () => {
    setBusy(true);
    setRemoveFailed(false);
    try {
      settle(await earRemove());
    } catch {
      setRemoveFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const { download } = status;
  let body: React.ReactNode;
  if (download.state === "downloading") {
    const percent =
      download.total > 0
        ? Math.min(100, Math.floor((download.received / download.total) * 100))
        : 0;
    body = (
      <div className="flex items-center gap-4 phone:flex-col phone:items-stretch">
        <div className="min-w-0 flex-1">
          <p className={`${line} mb-2 flex justify-between gap-3`}>
            <span>{words.downloading}</span>
            <span className="text-fg-muted tabular-nums">{percent}%</span>
          </p>
          <div
            role="progressbar"
            aria-label={words.downloading}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 overflow-hidden rounded-full bg-tint/[0.1]"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-glow-1 to-glow-2 transition-[width] duration-100"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <button type="button" onClick={() => void earDownloadCancel()} className={actionPill}>
          <X aria-hidden="true" />
          {words.cancel}
        </button>
      </div>
    );
  } else if (status.present) {
    // There, and either hearing or refusing to open (a damaged file).
    const broken = status.problem !== null;
    body = (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <p
          className={`${line} min-w-0 flex-1 ${broken ? "text-fg-muted" : ""}`}
          title={status.problem ?? undefined}
        >
          {broken ? words.damaged : t.selection.desk.hearing(heard ?? status.prints)}
        </p>
        {broken && (
          <button type="button" onClick={() => void start()} className={yesPill}>
            {words.redownload}
          </button>
        )}
        <button type="button" onClick={() => void remove()} disabled={busy} className={actionPill}>
          <Trash2 aria-hidden="true" />
          {words.remove}
        </button>
      </div>
    );
  } else {
    const failed = download.state === "failed" ? download.reason : null;
    body = (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {failed !== null && (
          <p className={`${line} min-w-0 flex-1 text-fg-muted`} title={failed}>
            {words.failed}
          </p>
        )}
        <button type="button" onClick={() => void start()} className={yesPill}>
          {failed !== null ? (
            words.retry
          ) : (
            <>
              <Download aria-hidden="true" className="mr-1.5 size-4" />
              {words.download(formatBytes(status.bytes))}
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <SettingsGroup title={t.settings.sections.hearing}>
      <p className={`${line} max-w-[62ch] text-pretty py-3 text-fg-muted`}>{words.lead}</p>
      <div className="py-3.5">
        {body}
        {removeFailed && (
          <p className={`${line} mt-2 text-fg-muted`} role="status">
            {words.removeFailed}
          </p>
        )}
      </div>
      {status.source && (
        <p className="py-3 font-bold text-[13px] text-fg-faint">
          {words.note(status.source, status.licence)}
        </p>
      )}
    </SettingsGroup>
  );
}
