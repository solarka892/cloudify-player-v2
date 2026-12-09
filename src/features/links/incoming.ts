import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import { openSoundCloudLink } from "@/features/command/link";
import { useOpener } from "@/features/library/nav";

// On Android, links come in through the system instead of the clipboard:
// «Share → Cloudify» from SoundCloud's own app or a browser, or a
// soundcloud.com link opened with Cloudify. The Android side finds the link
// and the app's Rust hands it over as `incoming-link`; it opens as a pasted
// link does. Nothing arrives on the desktop.

/** Mounted once by the shell. */
export function useIncomingLinks() {
  const opener = useOpener();
  useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    void listen<string>("incoming-link", (event) => {
      void openSoundCloudLink(event.payload, opener);
    })
      .then((unlisten) => {
        if (gone) unlisten();
        else stop = unlisten;
      })
      .catch(() => {
        // Not inside the app (a browser tab in development): nothing to hear.
      });
    return () => {
      gone = true;
      stop?.();
    };
  }, [opener]);
}
