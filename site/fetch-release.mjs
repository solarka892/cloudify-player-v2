// Copies the files of the latest GitHub release into site/download/, so the site can
// hand them out itself, and writes download/latest.json for the buttons.
// After publishing a new release: node site/fetch-release.mjs, then deploy the site.
// The files are not kept in git (see .gitignore): GitHub already keeps them.
import { createWriteStream, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const REPO = "solarka892/cloudify-player-v2";
const dir = join(dirname(fileURLToPath(import.meta.url)), "download");

const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
  headers: { Accept: "application/vnd.github+json" },
});
if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
const release = await res.json();

// Which file each button gives.
const want = {
  mac: /universal\.dmg$/,
  win: /x64-setup\.exe$/,
  msi: /\.msi$/,
  appimage: /\.AppImage$/,
  deb: /\.deb$/,
  rpm: /\.rpm$/,
};
// Files a release may lack: a phone build is taken when it is there.
const optional = { apk: /android\.apk$/, ipa: /\.ipa$/ };

mkdirSync(dir, { recursive: true });
for (const old of readdirSync(dir)) rmSync(join(dir, old));

const files = {};
for (const [key, re] of Object.entries({ ...want, ...optional })) {
  const asset = release.assets.find((a) => re.test(a.name));
  if (!asset && key in optional) continue;
  if (!asset) throw new Error(`no ${key} file in ${release.tag_name}`);
  process.stdout.write(`${asset.name} (${Math.round(asset.size / 1048576)} MB)… `);
  const file = await fetch(asset.browser_download_url);
  if (!file.ok || !file.body) throw new Error(`download of ${asset.name} failed: ${file.status}`);
  await pipeline(Readable.fromWeb(file.body), createWriteStream(join(dir, asset.name)));
  files[key] = { name: asset.name, size: asset.size };
  console.log("ok");
}

const version = release.tag_name.replace(/^v/, "");
writeFileSync(join(dir, "latest.json"), `${JSON.stringify({ version, files }, null, 2)}\n`);
console.log(`download/latest.json: ${version}`);
