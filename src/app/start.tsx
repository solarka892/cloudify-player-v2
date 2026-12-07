import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { queryClient } from "@/app/queryClient";
import { preloadResume } from "@/features/player/resumeKeeper";
import { WholeApp } from "@/features/problems/Part";
import { startDockIcon } from "@/features/theme/dockIcon";

/** Draws the app in the main window (the theme and language are already on the page). */
export function startApp(root: HTMLElement) {
  startDockIcon();
  // Where the player stopped last time is read while the app still asks who is signed in.
  void preloadResume();
  createRoot(root).render(
    <StrictMode>
      <WholeApp>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </WholeApp>
    </StrictMode>,
  );
}
