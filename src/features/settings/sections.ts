import {
  CloudUpload,
  Ear,
  HardDrive,
  Info,
  Keyboard,
  Link2,
  type LucideIcon,
  Palette,
  SlidersVertical,
  Sparkles,
} from "lucide-react";
import { type ComponentType, useMemo } from "react";
import { isIosApp, isMobileApp } from "@/api/app";
import { AiSettings } from "@/features/ai/AiSettings";
import { ConnectSettings } from "@/features/connect/ConnectSettings";
import { useEarStatus } from "@/features/selection/hearing";
import { AboutSettings } from "@/features/settings/AboutSettings";
import { AppSettings } from "@/features/settings/AppSettings";
import { HearingSettings } from "@/features/settings/HearingSettings";
import { LookSettings } from "@/features/settings/LookSettings";
import { SoundSettings } from "@/features/settings/SoundSettings";
import { StorageSettings } from "@/features/settings/StorageSettings";
import { SyncSettings } from "@/features/sync/SyncSettings";
import type { Words } from "@/i18n";

// The settings page's sections, in the order their chips stand. Adding one is
// one line here: an id (kept in «Назад» / «Вперёд» and the command line),
// its name in the chosen language, an icon, the component that draws it
// (built from `SettingsGroup` / `SettingRow` in `parts.tsx`) and, if it
// wants, more words the command line should find it by.
//
//   { id: "ai", title: (t) => t.ai.settingsTitle, icon: Sparkles, Component: AiSettings },

export interface SettingsSection {
  id: string;
  /** The section's name, in the words of the moment. */
  title: (t: Words) => string;
  icon: LucideIcon;
  Component: ComponentType;
  /** More words for the command line, in any language. */
  aliases?: readonly string[];
  /** Nothing in it means anything in the Android app: no chip there. */
  desktopOnly?: true;
  /** Shown only where the build can hear («Слух»: not phones, not Intel Macs). */
  needsHearing?: true;
}

const ALL_SECTIONS: readonly SettingsSection[] = [
  {
    id: "look",
    title: (t) => t.settings.sections.look,
    icon: Palette,
    Component: LookSettings,
    aliases: ["тема", "язык", "свет", "theme", "language", "light", "движение", "motion"],
  },
  {
    id: "sound",
    title: (t) => t.settings.sections.sound,
    icon: SlidersVertical,
    Component: SoundSettings,
    aliases: ["эквалайзер", "скорость", "таймер", "equaliser", "equalizer", "speed", "sleep"],
  },
  {
    id: "hearing",
    title: (t) => t.settings.sections.hearing,
    icon: Ear,
    Component: HearingSettings,
    aliases: ["слух", "нейросеть", "услышать", "hearing", "neural network", "model"],
    needsHearing: true,
  },
  {
    id: "storage",
    title: (t) => t.settings.sections.storage,
    icon: HardDrive,
    Component: StorageSettings,
    aliases: ["хранилище", "место", "приватность", "storage", "privacy", "disk"],
  },
  {
    id: "sync",
    title: (t) => t.sync.title,
    icon: CloudUpload,
    Component: SyncSettings,
    aliases: [
      "синхронизация",
      "облако",
      "icloud",
      "google drive",
      "dropbox",
      "onedrive",
      "яндекс диск",
      "sync",
      "cloud",
    ],
  },
  {
    id: "app",
    // On a phone the window and its keys are gone; only the reset is left.
    title: (t) => (isMobileApp() ? t.settings.sections.appAndroid : t.settings.sections.app),
    icon: Keyboard,
    Component: AppSettings,
    aliases: ["клавиши", "мини-плеер", "сброс", "keys", "mini player", "reset"],
  },
  {
    id: "connect",
    title: (t) => t.connect.title,
    icon: Link2,
    Component: ConnectSettings,
    aliases: [
      "last.fm",
      "lastfm",
      "скробблинг",
      "scrobble",
      "discord",
      "дискорд",
      "статус",
      "status",
    ],
  },
  {
    id: "ai",
    title: (t) => t.ai.settings.title,
    icon: Sparkles,
    Component: AiSettings,
    aliases: ["нейросеть", "ии", "ключ", "ollama", "openai", "anthropic", "claude", "ai", "key"],
  },
  {
    id: "about",
    title: (t) => t.settings.sections.about,
    icon: Info,
    Component: AboutSettings,
    aliases: ["версия", "лицензия", "version", "license", "about"],
  },
];

export const SETTINGS_SECTIONS: readonly SettingsSection[] = isMobileApp()
  ? ALL_SECTIONS.filter(
      // The phone's sync goes through Google Drive, which only the Android app has so far.
      (section) => !section.desktopOnly && !(isIosApp() && section.id === "sync"),
    )
  : ALL_SECTIONS;

/** The sections this build shows: «Слух» only where it can hear. */
export function useSettingsSections(): readonly SettingsSection[] {
  const built = useEarStatus().built;
  return useMemo(
    () => (built ? SETTINGS_SECTIONS : SETTINGS_SECTIONS.filter((one) => !one.needsHearing)),
    [built],
  );
}

/** A section by its id; an id nobody has (any more) is the first one. */
export function sectionById(
  id: string,
  sections: readonly SettingsSection[] = SETTINGS_SECTIONS,
): SettingsSection {
  return sections.find((section) => section.id === id) ?? (sections[0] as SettingsSection);
}
