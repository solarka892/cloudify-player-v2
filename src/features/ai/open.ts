import { useTab } from "@/app/history";
import { usePanels } from "@/features/player/panels";
import { useSearch } from "@/features/search/store";
import { useSettingsNav } from "@/features/settings/nav";

/** Opens the settings at «Нейросеть», from wherever a hint says how to turn it on. */
export function openAiSettings() {
  usePanels.getState().showLyrics(false);
  useSettingsNav.getState().open("ai");
  useSearch.getState().close();
  useTab.setState({ tab: "settings" });
}
