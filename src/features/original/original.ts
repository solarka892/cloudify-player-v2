import { useMutation } from "@tanstack/react-query";
import { isAndroidApp } from "@/api/app";
import { downloadOriginal, revealOriginal } from "@/api/original";
import type { Track } from "@/api/types";
import { usePlayer } from "@/features/player/store";
import { tr } from "@/i18n";
import { describeError } from "@/ui/errors";

// «Скачать оригинал»: the artist's own file (often WAV or FLAC), when the artist
// allows downloads. It goes into the computer's «Загрузки» as it is — it is
// not one of the app's saved tracks. The line in the player says how it went.

export function useDownloadOriginal() {
  return useMutation({
    mutationFn: (track: Track) => {
      usePlayer.getState().say(tr().track.original.saving(track.title));
      return downloadOriginal(track.id);
    },
    onSuccess: (saved) => {
      const words = tr().track.original;
      // The Android app has no file manager to show it in: just the line.
      usePlayer.getState().say(
        words.saved(saved.name),
        isAndroidApp()
          ? undefined
          : {
              label: words.show,
              run: () => void revealOriginal(saved.path).catch(() => undefined),
            },
      );
    },
    onError: (error, track) => {
      usePlayer.getState().say(tr().track.original.failed(track.title, describeError(error)));
    },
  });
}
