// Development only: where the player stopped, kept in this tab's localStorage
// (the app keeps it in its data folder through Rust), so reloading the browser
// tab picks the queue and the place back up the way restarting the app does.

import { ApiError } from "@/api/invoke";
import type { KeptResume, ResumePart } from "@/api/resume";

const KEYS: Record<ResumePart, string> = {
  queue: "cloudify.dev.resume.queue",
  place: "cloudify.dev.resume.place",
};

function read(part: ResumePart): unknown {
  try {
    return JSON.parse(localStorage.getItem(KEYS[part]) ?? "null");
  } catch {
    // Not JSON: as Rust does, as good as none.
    return null;
  }
}

/** The resume commands' answers; `undefined` for any other command. */
export function answerResume(command: string, args: Record<string, unknown>): unknown {
  switch (command) {
    case "resume_read": {
      const kept: KeptResume = { queue: read("queue"), place: read("place") };
      return kept;
    }
    case "resume_keep": {
      const part = args.part;
      if (part !== "queue" && part !== "place") throw new ApiError("app", "dev: no such part");
      localStorage.setItem(KEYS[part], JSON.stringify(args.save));
      return null;
    }
    case "resume_forget":
      localStorage.removeItem(KEYS.queue);
      localStorage.removeItem(KEYS.place);
      return null;
    default:
      return undefined;
  }
}
