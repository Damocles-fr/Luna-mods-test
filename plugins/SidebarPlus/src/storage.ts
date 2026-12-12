import { ReactiveStore } from "@luna/core";

import type { IconName } from "./icons";

export type Shortcut = {
	id: string;
	label: string;
	/** A TIDAL page, as in its address bar: pathname with an optional search */
	path: string;
	icon: IconName;
	enabled: boolean;
};

export type PageLink = { label: string; path: string };

export const RECENTLY_PLAYED_PATH = "/home/pages/CONTINUE_LISTEN_TO/view-all";
// The Home section of "My Most Listened" mixes (monthly, yearly and all time), TIDAL calls it HISTORY_MIXES
export const MOST_LISTENED_PATH = "/home/pages/HISTORY_MIXES/view-all";

export const DEFAULT_SHORTCUTS: Shortcut[] = [
	{ id: "recently-played", label: "Recently played", path: RECENTLY_PLAYED_PATH, icon: "recent", enabled: true },
	{ id: "most-listened", label: "My most listened", path: MOST_LISTENED_PATH, icon: "chart", enabled: true },
];

export const storage = await ReactiveStore.getPluginStorage("SidebarPlus", {
	/** "History" entry in the sidebar, opening the plugin's list of played tracks */
	history: true,
	/** Seconds a track must play before it counts as played */
	historyMinSeconds: 10,
	/** Oldest plays are dropped past this many */
	historyLimit: 5_000,
	shortcuts: DEFAULT_SHORTCUTS,
	hideStudio: true,
	hidePurchases: true,
	renameProfiles: true,
	/** Pages behind the "View all" links seen on Home, offered as shortcuts */
	discovered: [] as PageLink[],
});

const listeners = new Set<() => void>();
/** Runs `listener` whenever a setting changes from the settings page */
export const onSettingsChange = (listener: () => void) => {
	listeners.add(listener);
	return () => void listeners.delete(listener);
};
export const settingsChanged = () => {
	for (const listener of listeners) listener();
};
