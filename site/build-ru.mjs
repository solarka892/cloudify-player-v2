// Writes ru/index.html: the main page with its text already in Russian, so search
// engines (Yandex above all) can read the Russian site without running scripts.
// Run it after any change to index.html or the RU dictionary in main.js:
//   node site/build-ru.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SITE = "https://cloudify-player-v2.vercel.app";
let html = readFileSync(join(here, "index.html"), "utf8");
const js = readFileSync(join(here, "main.js"), "utf8");

// The dictionary is a plain object literal in main.js: take it from there, so both stay one.
const literal = js.match(/const RU = (\{[\s\S]*?\n\});/)?.[1];
if (!literal) throw new Error("RU dictionary not found in main.js");
const RU = new Function(`return ${literal};`)();

/** Replace the inner HTML of the element carrying data-t="key", nested tags included. */
function translate(source, key, text) {
  const at = source.indexOf(`data-t="${key}"`);
  if (at < 0) return source;
  const open = source.lastIndexOf("<", at);
  const tag = source.slice(open + 1).match(/^[a-z0-9]+/i)?.[0];
  const start = source.indexOf(">", at) + 1;
  const pattern = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
  pattern.lastIndex = start;
  let depth = 1;
  for (let m = pattern.exec(source); m; m = pattern.exec(source)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return source.slice(0, start) + text + source.slice(m.index);
  }
  throw new Error(`unclosed <${tag}> for ${key}`);
}

const keys = [...html.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]);
const missing = keys.filter((k) => !(k in RU));
if (missing.length) console.warn("no Russian text for:", missing.join(", "));
for (const key of keys) if (key in RU) html = translate(html, key, RU[key]);

const title = "Cloudify — прокачанный SoundCloud";
const description =
  "Бесплатный клиент SoundCloud для компьютера: все твои лайки, своя подборка по дневнику прослушиваний и бережный плеер. macOS, Windows, Linux.";
const swaps = [
  ['<html lang="en">', '<html lang="ru" data-page="ru">'],
  [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
  [/(<meta name="description" content=")[^"]*/, `$1${description}`],
  [/(<meta property="og:title" content=")[^"]*/, `$1${title}`],
  [/(<meta property="og:description" content=")[^"]*/, `$1${description}`],
  [/\/img\/og-en\.png/g, "/img/og-ru.png"],
  [/(<meta property="og:url" content=")[^"]*/, `$1${SITE}/ru`],
  [/(<link rel="canonical" href=")[^"]*/, `$1${SITE}/ru`],
  [/"url": "[^"]*"/, `"url": "${SITE}/ru"`],
  [/"description": "A free, unofficial desktop client for SoundCloud\."/, '"description": "Бесплатный неофициальный клиент SoundCloud для компьютера."'],
  [/\/img\/en-/g, "/img/ru-"],
  [/video-poster-en/g, "video-poster-ru"],
  [/cloudify-en\.mp4/g, "cloudify-ru.mp4"],
  ['alt="Cloudify\'s home screen: the mix under the light from the cover"', 'alt="Главный экран Cloudify: подборка в свете обложки"'],
  ['aria-label="Language"', 'aria-label="Язык"'],
  [/<meta property="og:type" content="website">/, '<meta property="og:type" content="website">\n  <meta property="og:locale" content="ru_RU">'],
];
for (const [from, to] of swaps) {
  if (!(typeof from === "string" ? html.includes(from) : from.test(html))) throw new Error(`not found: ${from}`);
  html = html.replace(from, to);
}

html = html.replace("<head>", "<head>\n  <!-- Made by build-ru.mjs from index.html: edit those, not this. -->");
mkdirSync(join(here, "ru"), { recursive: true });
writeFileSync(join(here, "ru", "index.html"), html);
console.log(`ru/index.html: ${keys.length} texts`);
