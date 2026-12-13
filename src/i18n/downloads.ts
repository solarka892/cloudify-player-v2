import { area } from "@/i18n/area";
import { common } from "@/i18n/common";
import { countIn } from "@/i18n/numbers";

// «Загрузки»: saving tracks to play without a network — the buttons, the
// page, the player's notices about them and what goes wrong.

/** «12 треков» / "12 tracks". */
const tracksRu = common.ru.tracks;
const tracksEn = common.en.tracks;

export const downloads = area({
  ru: {
    /** Why a download stopped, in plain words. */
    reasons: {
      goPlus: "Go+ не скачивается: без подписки это 30 секунд, а с ней файл пережил бы подписку",
      encrypted: "SoundCloud отдаёт этот трек только зашифрованным — сохранить его нельзя",
      network: "Пропала сеть — продолжу сам, когда она вернётся",
      notAvailable: "SoundCloud не отдаёт этот трек здесь",
      refused: "SoundCloud не дал скачать этот трек",
      notFound: "Трека больше нет на SoundCloud",
      rateLimited: "SoundCloud просит подождать — попробуй чуть позже",
      expired: "Вход устарел — войди заново, и загрузка пойдёт дальше",
      storage: "Не получилось записать файл: может, на диске нет места",
      decode: "SoundCloud прислал звук в незнакомом виде",
      failed: "Загрузка не удалась",
    },
    /** What the player's notice says about a press. */
    says: {
      alreadySaved: "Уже скачано",
      alreadyComing: "Уже скачивается",
      allSaved: "Всё уже скачано",
      allSavedOrComing: "Всё уже скачано или скачивается",
      /** One track SoundCloud would not give: `why` is one of `reasons`. */
      refusedOne: (title: string, why: string) => `«${title}» — ${why.toLowerCase()}`,
      savingOne: (title: string) => `Скачиваю «${title}»`,
      /** `what` names the list they came from: «из «Ночной плейлист»». */
      saving: (n: number, what?: string) => `Скачиваю ${tracksRu(n)}${what ? ` ${what}` : ""}`,
      refused: (n: number) => `${tracksRu(n)} не скачать (Go+ или под замком)`,
      deletedOne: (title: string) => `Удалил скачанное: «${title}»`,
      deleted: (n: number) => `Удалил скачанное: ${tracksRu(n)}`,
      deletedShort: "Удалил скачанное",
    },
    /** What «Что не так» calls an action Rust refused. */
    failed: {
      save: "Не получилось скачать",
      pause: "Загрузка не встала на паузу",
      resume: "Загрузка не пошла дальше",
      pauseAll: "Загрузки не встали на паузу",
      resumeAll: "Загрузки не пошли дальше",
      cancel: "Загрузка не отменилась",
      delete: "Скачанное не удалилось",
      open: "Загрузки не открылись",
    },
    /** After a refused action's title, when the folder itself is the trouble. */
    folderClosed: "папка загрузок не открылась.",
    /** A download that stopped for good, filed with «Что не так». */
    notSaved: {
      title: (n: number) => (n > 1 ? `Не скачались ${tracksRu(n)}` : "Трек не скачался"),
      text: (title: string, why: string) => `«${title}»: ${why}. Причина каждого — в «Загрузках».`,
      short: "Не скачалось",
    },
    /** Why a track can never be saved. */
    never: {
      local: "Это твой файл — он уже на компьютере",
      goPlus: "Go+ не скачивается",
      unplayable: "Этот трек здесь не играет — скачать его нельзя",
    },
    /** What a press on a track's round does, in its title. */
    button: {
      none: "Скачать — будет играть без интернета",
      queued: "Ждёт своей очереди — нажми, чтобы поставить на паузу",
      running: (percent: number) => `Скачивается · ${percent} % — нажми, чтобы поставить на паузу`,
      paused: (percent: number) => `На паузе · ${percent} % — нажми, чтобы продолжить`,
      retry: (why: string) => `${why}. Нажми, чтобы попробовать снова`,
      saved: "Скачано — играет без интернета. Нажми, чтобы удалить копию",
    },
    /** A whole list's round. */
    list: {
      loading: "Список ещё загружается",
      nothing: "Здесь нечего скачать: только Go+ или то, что здесь не играет",
      all: "Всё скачано — играет без интернета. Нажми, чтобы удалить копии",
      some: (have: number, of: number) =>
        `Скачано ${countIn("ru", have)} из ${countIn("ru", of)} — скачать остальное`,
      cancel: (left: number) =>
        `Отменить загрузку: ещё не скачано ${countIn("ru", left)}. Скачанное останется`,
    },
    /** The «Загрузки» page. */
    view: {
      running: (percent: number) => `Скачивается · ${percent} %`,
      queued: "Ждёт очереди",
      paused: (percent: number) => `На паузе · ${percent} %`,
      cancel: "Отменить загрузку",
      cancelOne: (title: string) => `Отменить загрузку: ${title}`,
      shuffleFound: "Перемешать найденное",
      shuffle: "Перемешать загрузки",
      find: "Найти в загрузках",
      going: "Скачивается",
      pauseAll: "Пауза всем",
      resumeAll: "Продолжить все",
      more: (n: number) => `и ещё ${countIn("ru", n)} в очереди`,
      saved: "Скачано",
      found: (n: number) => `нашлось ${countIn("ru", n)}`,
      savedCount: (n: number, size: string) =>
        `${tracksRu(n)} · ${size} · только на этом компьютере`,
      deleteAll: "Удалить все копии",
      empty:
        "Здесь будет то, что ты скачаешь: нажми ↓ у трека или «Скачать» у плейлиста — и он будет играть без интернета.",
      wall: "Загрузки",
    },
  },
  en: {
    reasons: {
      goPlus:
        "Go+ can't be downloaded: without a subscription it's 30 seconds, and with one the file would outlive it",
      encrypted: "SoundCloud only gives this track encrypted, so it can't be saved",
      network: "Connection lost: the download goes on by itself once it's back",
      notAvailable: "SoundCloud doesn't give this track here",
      refused: "SoundCloud didn't let this track be downloaded",
      notFound: "The track is no longer on SoundCloud",
      rateLimited: "SoundCloud asks to wait: try again a bit later",
      expired: "Sign-in expired: sign in again, and the download goes on",
      storage: "Couldn't write the file: maybe the disk is full",
      decode: "SoundCloud sent the sound in an unfamiliar format",
      failed: "The download failed",
    },
    says: {
      alreadySaved: "Already downloaded",
      alreadyComing: "Already downloading",
      allSaved: "Everything's already downloaded",
      allSavedOrComing: "Everything's already downloaded or on its way",
      refusedOne: (title: string, why: string) => `“${title}” — ${why}`,
      savingOne: (title: string) => `Downloading “${title}”`,
      saving: (n: number, what?: string) => `Downloading ${tracksEn(n)}${what ? ` ${what}` : ""}`,
      refused: (n: number) => `${tracksEn(n)} can't be downloaded (Go+ or locked)`,
      deletedOne: (title: string) => `Deleted from downloads: “${title}”`,
      deleted: (n: number) => `Deleted from downloads: ${tracksEn(n)}`,
      deletedShort: "Deleted from downloads",
    },
    failed: {
      save: "Couldn't download",
      pause: "The download didn't pause",
      resume: "The download didn't resume",
      pauseAll: "Downloads didn't pause",
      resumeAll: "Downloads didn't resume",
      cancel: "The download didn't cancel",
      delete: "Downloaded copies weren't deleted",
      open: "Downloads didn't open",
    },
    folderClosed: "the downloads folder didn't open.",
    notSaved: {
      title: (n: number) => (n > 1 ? `${tracksEn(n)} didn't download` : "A track didn't download"),
      text: (title: string, why: string) =>
        `“${title}”: ${why}. Each track's reason is in “Downloads”.`,
      short: "Didn't download",
    },
    never: {
      local: "This is your own file: it's already on this computer",
      goPlus: "Go+ can't be downloaded",
      unplayable: "This track won't play here, so it can't be downloaded",
    },
    button: {
      none: "Download: it will play without internet",
      queued: "Waiting its turn: press to pause",
      running: (percent: number) => `Downloading · ${percent}%: press to pause`,
      paused: (percent: number) => `Paused · ${percent}%: press to continue`,
      retry: (why: string) => `${why}. Press to try again`,
      saved: "Downloaded: plays without internet. Press to delete the copy",
    },
    list: {
      loading: "The list is still loading",
      nothing: "Nothing to download here: only Go+ or tracks that don't play here",
      all: "All downloaded: plays without internet. Press to delete the copies",
      some: (have: number, of: number) =>
        `Downloaded ${countIn("en", have)} of ${countIn("en", of)}: download the rest`,
      cancel: (left: number) =>
        `Cancel download: ${countIn("en", left)} not downloaded yet. What's downloaded stays`,
    },
    view: {
      running: (percent: number) => `Downloading · ${percent}%`,
      queued: "Waiting",
      paused: (percent: number) => `Paused · ${percent}%`,
      cancel: "Cancel download",
      cancelOne: (title: string) => `Cancel download: ${title}`,
      shuffleFound: "Shuffle results",
      shuffle: "Shuffle downloads",
      find: "Find in downloads",
      going: "Downloading",
      pauseAll: "Pause all",
      resumeAll: "Resume all",
      more: (n: number) => `and ${countIn("en", n)} more in the queue`,
      saved: "Downloaded",
      found: (n: number) => `${countIn("en", n)} found`,
      savedCount: (n: number, size: string) => `${tracksEn(n)} · ${size} · only on this computer`,
      deleteAll: "Delete all copies",
      empty:
        "What you download will be here: press ↓ on a track or “Download” on a playlist, and it will play without internet.",
      wall: "Downloads",
    },
  },
});
