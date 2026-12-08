// Renders the promo: `node render.mjs [ru|en|all] [--music public/path] [--out file] [--still sec,sec]`.
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const which = args[0] && !args[0].startsWith("--") ? args[0] : "all";
const langs = which === "all" ? ["ru", "en"] : [which];
const music = opt("music") ?? "music/theme.wav";
const stills = opt("still")?.split(",").map(Number);
// The headless Chrome already on this machine (Remotion would otherwise fetch its own).
const browserExecutable = process.env.REMOTION_CHROME ?? undefined;

const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
for (const lang of langs) {
  const inputProps = { lang, music, pulse: music === "music/theme.wav" };
  const composition = await selectComposition({ serveUrl, id: `promo-${lang}`, inputProps, browserExecutable });
  if (stills) {
    for (const s of stills) {
      const out = `out/still-${lang}-${s}.png`;
      await renderStill({ composition, serveUrl, output: out, frame: Math.round(s * 30), inputProps, browserExecutable });
      console.log("still", out);
    }
    continue;
  }
  const out = opt("out") ?? `out/cloudify-${lang}.mp4`;
  await renderMedia({
    composition, serveUrl, codec: "h264", outputLocation: out, inputProps, browserExecutable,
    crf: 18, audioBitrate: "256k", concurrency: 6,
    onProgress: ({ progress }) => process.stdout.write(`\r${lang} ${(progress * 100).toFixed(0)}%   `),
  });
  console.log("\nrendered", out);
}
