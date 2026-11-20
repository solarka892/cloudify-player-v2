import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "@/styles/index.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { queryClient } from "@/app/queryClient";
import { preloadResume } from "@/features/player/resumeKeeper";
import { WholeApp } from "@/features/problems/Part";
import { startDockIcon } from "@/features/theme/dockIcon";
import { startTheme } from "@/features/theme/theme";
import { startLang } from "@/i18n/lang";

// The chosen theme and language are on the page before anything is drawn.
startTheme();
startLang();
startDockIcon();

// Where the player stopped last time is read while the app still asks who is signed in.
void preloadResume();

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

createRoot(root).render(
  <StrictMode>
    <WholeApp>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </WholeApp>
  </StrictMode>,
);
