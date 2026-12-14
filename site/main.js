// Cloudify's site: two languages, a download button that knows your system,
// and the light that changes colour like the app's does with each cover.
// No trackers, no cookies: the language choice stays in localStorage only.

const REPO = "solarka892/cloudify-player-v2";
const RELEASES = `https://github.com/${REPO}/releases/latest`;

const RU = {
  "nav.features": "Возможности",
  "nav.video": "Видео",
  "nav.privacy": "Приватность",
  "nav.download": "Скачать",
  "hero.eyebrow": "Бесплатно · Открытый код · v1.0",
  "hero.title": "Прокачанный<br>SoundCloud.",
  "hero.lead":
    "Приложение для компьютера: все твои лайки, своя подборка из дневника прослушиваний и бережный плеер. Тёмная комната с одним светом — обложкой того, что играет.",
  "hero.get": "Скачать",
  "hero.other": "Другие системы",
  "hero.gh": "Код на GitHub",
  "priv.check": "Не верь на слово — загляни в код →",
  "open.title": "Открытый код с первой строчки.",
  "open.p": "Cloudify делается открыто, под лицензией MIT. Посмотри, как он устроен, собери сам, расскажи, что сломалось, — или просто поставь звезду, если нравится.",
  "open.star": "Звезда на GitHub",
  "open.bug": "Сообщить об ошибке",
  "open.rel": "Все версии",
  "dl.all": "Контрольные суммы и старые версии →",
  "dl.also": "Ещё:",
  "dl.gh": "Или скачай те же файлы с GitHub →",
  "foot.issues": "Ошибки и идеи",
  "foot.rel": "Релизы",
  "hero.fine": "macOS · Windows · Linux",
  "video.title": "Cloudify за минуту",
  "f1.k": "Библиотека",
  "f1.t": "Все лайки. А не последние двадцать.",
  "f1.p":
    "Лайки, плейлисты, альбомы, репосты, станции и история — стеной обложек, которую можно листать по месяцам. «Перемешать все» мешает весь список, каждый твой лайк, а не только то, что успело загрузиться.",
  "f2.k": "Подборка и дневник",
  "f2.t": "Подборка, которая знает, что ты правда слушаешь.",
  "f2.p":
    "Cloudify ведёт дневник: что ты дослушал, что пропустил и когда, — и подбирает следующее по нему, с короткой строкой «почему». Настроения, ползунок между знакомым и новым, «больше такого» и «не то» прямо в плеере.",
  "f3.k": "Плеер",
  "f3.t": "Бережный плеер.",
  "f3.p":
    "Плавные переходы, одинаковая громкость у громких и тихих заливов, эквалайзер на 10 полос, ночной режим, тексты в такт — даже у замедленных и ускоренных версий, и полноэкранное «Сейчас играет», где свет пляшет под музыку.",
  "f4.k": "Звук",
  "f4.t": "Настроил один раз — и так и осталось.",
  "f4.p":
    "Готовые настройки или десять полос руками, баланс, плавный переход до двенадцати секунд и ночной режим, который делает громкие места тише, — чтобы ночью не тянуться к громкости.",
  "f5.k": "Всё остальное",
  "f5.t": "Одна строка для всего.",
  "f5.p":
    "Нажми ⌘K или Ctrl+K и пиши: трек, раздел, настройку, команду. Артисты открываются со своим радио и закреплённым, перезаливы — с настоящими названиями, а весь SoundCloud — в паре клавиш.",
  "more.title": "И много приятных мелочей",
  "g1.t": "Без интернета",
  "g1.p": "Скачивай треки и плейлисты. Без сети приложение сразу открывается на них.",
  "g2.t": "Свои файлы",
  "g2.p": "mp3, m4a, flac, ogg и wav в библиотеке и плейлистах — обрезанные и с затуханием, как хочешь.",
  "g3.t": "Настоящие названия",
  "g3.p": "«Баста - Вязки (ПРЕМЬЕРА) [HQ] 2026» превращается в «Вязки» от Басты.",
  "g4.t": "Чистка лайков",
  "g4.p": "Находит лайки, которые ты всё время пропускаешь, и говорит почему.",
  "g5.t": "Last.fm и Discord",
  "g5.p": "Скробблинг и статус — по твоей настройке.",
  "g6.t": "Синхронизация",
  "g6.p": "Настройки, дневник и файлы через твою облачную папку — iCloud, Google Диск, Dropbox.",
  "g7.t": "Нейросеть по желанию",
  "g7.p": "«Что-то грустное под дождь» — по твоему ключу или локальной Ollama. Выключена, пока не включишь.",
  "g8.t": "Семь языков, две темы",
  "g8.p": "Русский, английский, украинский, белорусский, немецкий, испанский, французский. Тёмная, светлая или как в системе.",
  "priv.title": "Твоя музыка остаётся твоей.",
  "priv.p1":
    "Токен SoundCloud живёт в связке ключей системы — никогда в файле и никогда в логах. Приложение ходит в SoundCloud и в LRCLIB за текстами песен.",
  "priv.p2":
    "Всё остальное — погода, Last.fm, Discord, нейросеть — выключено, пока сам не включишь, и в настройках написано, что именно уходит. Ни телеметрии, ни аналитики, ни своего сервера. Этот сайт тоже за тобой не следит.",
  "dl.title": "Скачать Cloudify",
  "dl.sub": "Бесплатно и навсегда. Версия",
  "dl.mac": "Apple silicon и Intel · .dmg",
  "dl.win": "Windows 10 и 11 · .exe",
  "dl.linux": ".AppImage · .deb · .rpm",
  "dl.first": "При первом запуске нужен один лишний клик — вот почему",
  "dl.why": "Cloudify не подписан платным сертификатом Apple или Microsoft, поэтому система его пока не знает.",
  "dl.macsteps":
    "<b>macOS:</b> открой приложение один раз, потом зайди в Системные настройки → Конфиденциальность и безопасность и нажми «Всё равно открыть» рядом с Cloudify.",
  "dl.android": "Android 8 и новее · .apk",
  "dl.ios": "Тестовая сборка · .ipa через AltStore",
  "dl.iossteps":
    "<b>iPhone (тест):</b> .ipa не подписан. Поставь его через AltStore или Sideloadly со своим Apple ID; с бесплатным Apple ID его нужно переставлять раз в 7 дней.",
  "dl.winsteps":
    "<b>Windows:</b> если SmartScreen предупреждает о неизвестном издателе, нажми «Подробнее» → «Выполнить в любом случае».",
  "foot.disc":
    "Неофициальный клиент. Не связан с SoundCloud. SoundCloud — товарный знак SoundCloud Global Limited &amp; Co. KG.",
  "foot.lic": "Лицензия MIT",
};

const GET = {
  en: {
    mac: "Download for macOS",
    win: "Download for Windows",
    linux: "Download for Linux",
    android: "Download for Android",
    ios: "Download for iPhone",
  },
  ru: {
    mac: "Скачать для macOS",
    win: "Скачать для Windows",
    linux: "Скачать для Linux",
    android: "Скачать для Android",
    ios: "Скачать для iPhone",
  },
};

// The English text is the page itself; keep it to switch back.
const EN = {};
for (const el of document.querySelectorAll("[data-t]")) EN[el.dataset.t] = el.innerHTML;

const os = (() => {
  const ua = navigator.userAgent;
  if (/Android/.test(ua)) return "android";
  if (/iPhone|iPad/.test(ua)) return "ios";
  if (/Windows/.test(ua)) return "win";
  if (/Mac OS X|Macintosh/.test(ua) && !/iPhone|iPad/.test(ua)) return "mac";
  if (/Linux/.test(ua) && !/Android/.test(ua)) return "linux";
  return null;
})();

// /ru is its own page, written in Russian (made by build-ru.mjs), so search engines
// see both languages. The main page still switches itself for Russian browsers.
const onRuPage = document.documentElement.dataset.page === "ru";

let lang = (() => {
  if (onRuPage) return "ru";
  const kept = localStorage.getItem("lang");
  if (kept === "ru" || kept === "en") return kept;
  return navigator.languages.some((l) => /^(ru|uk|be|kk)\b/i.test(l)) ? "ru" : "en";
})();

function apply() {
  const dict = lang === "ru" ? RU : EN;
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll("[data-t]")) {
    const text = dict[el.dataset.t];
    if (text) el.innerHTML = text;
  }
  for (const img of document.querySelectorAll("img[data-shot]")) img.src = `/img/${lang}-${img.dataset.shot}.jpg`;
  const video = document.getElementById("promo");
  video.poster = `/img/video-poster-${lang}.jpg`;
  const source = video.querySelector("source");
  if (!source.src.endsWith(`cloudify-${lang}.mp4`)) {
    source.src = `/video/cloudify-${lang}.mp4`;
    video.load();
  }
  document.title = lang === "ru" ? "Cloudify — прокачанный SoundCloud" : "Cloudify — SoundCloud, upgraded";
  document.querySelector(".lang").textContent = lang === "ru" ? "EN" : "RU";
  if (os) document.getElementById("get-label").textContent = GET[lang][os];
}

document.querySelector(".lang").addEventListener("click", () => {
  lang = lang === "ru" ? "en" : "ru";
  localStorage.setItem("lang", lang);
  // The Russian page has no English text in it: go to the main page for English.
  if (onRuPage) location.href = "/";
  else apply();
});

// macOS window buttons on every framed screen.
for (const win of document.querySelectorAll(".window")) {
  const lights = document.createElement("span");
  lights.className = "lights";
  lights.innerHTML = "<i></i><i></i><i></i>";
  win.append(lights);
}

// The files are served by this site itself (download/latest.json, written by
// fetch-release.mjs); without it, straight links to the latest GitHub release.
async function links() {
  if (os) document.querySelector(`.os[data-os="${os}"]`)?.classList.add("mine");
  const mb = (bytes) => `${Math.round(bytes / 1048576)} ${lang === "ru" ? "МБ" : "MB"}`;
  let version;
  let files;
  try {
    const res = await fetch("/download/latest.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(String(res.status));
    const latest = await res.json();
    version = latest.version;
    files = Object.fromEntries(
      Object.entries(latest.files).map(([key, f]) => [key, { href: `/download/${f.name}`, size: f.size }]),
    );
  } catch {
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
      if (!res.ok) return;
      const release = await res.json();
      version = release.tag_name.replace(/^v/, "");
      const pick = (re) => {
        const a = release.assets.find((x) => re.test(x.name));
        return { href: a?.browser_download_url ?? RELEASES, size: a?.size };
      };
      files = {
        mac: pick(/universal\.dmg$/),
        win: pick(/x64-setup\.exe$/),
        appimage: pick(/\.AppImage$/),
        msi: pick(/\.msi$/),
        deb: pick(/\.deb$/),
        rpm: pick(/\.rpm$/),
      };
      // Phones only when the release has them: no fallback to the releases page.
      for (const [key, re] of [["apk", /android\.apk$/], ["ipa", /\.ipa$/]]) {
        const a = release.assets.find((x) => re.test(x.name));
        if (a) files[key] = { href: a.browser_download_url, size: a.size };
      }
    } catch {
      return; // Offline or rate-limited: the buttons keep pointing at the releases page.
    }
  }
  const byOs = {
    mac: files.mac,
    win: files.win,
    linux: files.appimage,
    android: files.apk,
    ios: files.ipa,
  };
  for (const card of document.querySelectorAll(".os")) {
    const file = byOs[card.dataset.os];
    // A phone's card stays hidden until the release has its file.
    if (!file) continue;
    card.hidden = false;
    card.closest(".oses[hidden]")?.removeAttribute("hidden");
    card.href = file.href;
    card.toggleAttribute("download", file.href.startsWith("/"));
    if (file.size) card.dataset.size = mb(file.size);
  }
  for (const link of document.querySelectorAll("[data-file]")) {
    const file = files[link.dataset.file];
    if (file) {
      link.href = file.href;
      link.toggleAttribute("download", file.href.startsWith("/"));
    }
  }
  if (os && byOs[os]) {
    const get = document.getElementById("get");
    get.href = byOs[os].href;
    get.toggleAttribute("download", byOs[os].href.startsWith("/"));
  }
  document.getElementById("ver").textContent = version;
}

// The light changes colour now and then, as it does with each new cover.
const PALETTES = [
  ["#f2876f", "#e85aa0", "#7d6cf2"],
  ["#4fd18b", "#c7e86a", "#3f8cf0"],
  ["#ff9f43", "#ff5e7e", "#b05cff"],
  ["#3fc6e0", "#7d6cf2", "#e85aa0"],
];
let turn = 0;
const root = document.documentElement.style;
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  setInterval(() => {
    turn = (turn + 1) % PALETTES.length;
    const [a, b, c] = PALETTES[turn];
    root.setProperty("--a", a);
    root.setProperty("--b", b);
    root.setProperty("--c", c);
  }, 7000);
}

const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        e.target.classList.add("in");
        seen.unobserve(e.target);
      }
  },
  { rootMargin: "0px 0px -10% 0px" },
);
for (const el of document.querySelectorAll(".reveal")) seen.observe(el);

apply();
links();
