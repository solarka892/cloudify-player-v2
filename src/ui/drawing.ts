// Whether the window draws lightly: no moving light, no blur behind glass, no
// grain. Chosen in «Настройки» («Отрисовка»), or found by the window itself
// when it draws too slowly: on some Windows computers WebView2 showed about one
// frame a minute while presses still worked, and the heavy parts are what it
// chokes on. Marked on <html> as `data-lite` (read by the stylesheet and by
// `stillMotion()`).

const SLOW_KEY = "cloudify.slowDrawing";

/** How long one look at the frame rate lasts, and how often the window looks. */
const SAMPLE_MS = 3000;
const FIRST_LOOK_MS = 4000;
const LOOK_EVERY_MS = 60_000;
/** Fewer frames than this in one look (about 2 a second) is drawing too slowly. */
const SLOW_FRAMES = 6;
/** Two slow looks in a row, so one long hitch is not taken for it. */
const STRIKES = 2;

/** Whether this computer was found drawing too slowly before (kept across starts). */
export function foundSlow(): boolean {
  try {
    return localStorage.getItem(SLOW_KEY) === "1";
  } catch {
    return false;
  }
}

/** Forgets that it was found slow: «Сама решает» picked again looks afresh. */
export function forgetSlow() {
  try {
    localStorage.removeItem(SLOW_KEY);
  } catch {
    // Storage unavailable: nothing was kept.
  }
}

function rememberSlow() {
  try {
    localStorage.setItem(SLOW_KEY, "1");
  } catch {
    // Storage unavailable: it holds for this run.
  }
}

/** Counts frames for `SAMPLE_MS`; `null` when the window was hidden meanwhile (no frames are due). */
function sample(): Promise<number | null> {
  return new Promise((resolve) => {
    let frames = 0;
    let hidden = document.hidden;
    let frame = requestAnimationFrame(function tick() {
      frames += 1;
      frame = requestAnimationFrame(tick);
    });
    const onVisibility = () => {
      if (document.hidden) hidden = true;
    };
    document.addEventListener("visibilitychange", onVisibility);
    // A timer, not a frame: it fires on time even when frames do not come.
    setTimeout(() => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
      resolve(hidden || document.hidden ? null : frames);
    }, SAMPLE_MS);
  });
}

/**
 * Looks at the frame rate now and then (a few seconds a minute, so it costs
 * nothing the rest of the time) and calls `onSlow` once, after two slow looks
 * in a row. Returns the stop.
 */
export function watchDrawing(onSlow: () => void): () => void {
  let stopped = false;
  let strikes = 0;
  let wait: ReturnType<typeof setTimeout> | undefined;
  const look = async () => {
    if (stopped) return;
    const frames = document.hidden ? null : await sample();
    if (stopped) return;
    if (frames !== null) strikes = frames < SLOW_FRAMES ? strikes + 1 : 0;
    if (strikes >= STRIKES) {
      rememberSlow();
      onSlow();
      return;
    }
    // A slow look is checked again at once, not in a minute.
    wait = setTimeout(look, strikes > 0 ? 0 : LOOK_EVERY_MS);
  };
  wait = setTimeout(look, FIRST_LOOK_MS);
  return () => {
    stopped = true;
    clearTimeout(wait);
  };
}

/** Whether the window draws lightly now. */
export function lightDrawing(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.lite === "1";
}

/** What the window draws with and how fast, for «О приложении» (to send when the light lags). */
export interface DrawingReport {
  /** The graphics card the page draws with, as WebGL names it; `null` when it will not say. */
  gpu: string | null;
  /** Frames a second; `null` when the window was hidden while it counted. */
  fps: number | null;
}

/** The graphics card's name, read once from a throwaway WebGL context. */
function graphicsCard(): string | null {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return null;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info
      ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return typeof name === "string" && name ? name : null;
  } catch {
    return null;
  }
}

/** Measures for about three seconds (the frame rate is the average over them). */
export async function drawingReport(): Promise<DrawingReport> {
  const frames = await sample();
  return {
    gpu: graphicsCard(),
    fps: frames === null ? null : Math.round(frames / (SAMPLE_MS / 1000)),
  };
}
