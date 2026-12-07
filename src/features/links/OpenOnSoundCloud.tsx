import { ExternalLink } from "lucide-react";
import { openInBrowser } from "@/api/links";
import { usePlayer } from "@/features/player/store";
import { tr, useT } from "@/i18n";

/** Opens a soundcloud.com page in the default browser; a failure is said in the player's line. */
export function openOnSoundCloud(url: string | null) {
  if (!url) return;
  openInBrowser(url).catch(() => usePlayer.getState().say(tr().shell.openFailed));
}

/** The round «Открыть на SoundCloud» beside «Скопировать ссылку» on a page. */
export function OpenOnSoundCloud({ url, className }: { url: string | null; className: string }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => openOnSoundCloud(url)}
      disabled={!url}
      aria-label={t.shell.openOnSoundCloud}
      title={t.shell.openOnSoundCloud}
      className={className}
    >
      <ExternalLink className="size-5" aria-hidden="true" />
    </button>
  );
}
