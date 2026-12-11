import type { Words } from "@/i18n";
import { ai } from "@/i18n/es/ai";
import { artist } from "@/i18n/es/artist";
import { assistant } from "@/i18n/es/assistant";
import { command } from "@/i18n/es/command";
import { common } from "@/i18n/es/common";
import { connect } from "@/i18n/es/connect";
import { diary } from "@/i18n/es/diary";
import { downloads } from "@/i18n/es/downloads";
import { fullscreen } from "@/i18n/es/fullscreen";
import { genres } from "@/i18n/es/genres";
import { home } from "@/i18n/es/home";
import { inbox } from "@/i18n/es/inbox";
import { later } from "@/i18n/es/later";
import { library } from "@/i18n/es/library";
import { local } from "@/i18n/es/local";
import { lyrics } from "@/i18n/es/lyrics";
import { names } from "@/i18n/es/names";
import { player } from "@/i18n/es/player";
import { playlists } from "@/i18n/es/playlists";
import { problems } from "@/i18n/es/problems";
import { search } from "@/i18n/es/search";
import { selection } from "@/i18n/es/selection";
import { session } from "@/i18n/es/session";
import { settings } from "@/i18n/es/settings";
import { shell } from "@/i18n/es/shell";
import { social } from "@/i18n/es/social";
import { sound } from "@/i18n/es/sound";
import { storage } from "@/i18n/es/storage";
import { sync } from "@/i18n/es/sync";
import { track } from "@/i18n/es/track";
import { ui } from "@/i18n/es/ui";

/** The interface's words in this language. */
export const words: Words = {
  common,
  shell,
  ui,
  problems,
  session,
  storage,
  sync,
  settings,
  social,
  player,
  sound,
  lyrics,
  fullscreen,
  downloads,
  library,
  later,
  local,
  playlists,
  names,
  selection,
  home,
  diary,
  inbox,
  track,
  artist,
  command,
  search,
  genres,
  ai,
  connect,
  assistant,
};
