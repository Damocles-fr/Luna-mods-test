import { ReactiveStore } from "@luna/core";

import type { IconName } from "./icons";

export type Shortcut = {
	id: string;
	label: string;
	/** A TIDAL page, as in its address bar: pathname with an optional search */
	path: string;
	icon: IconName;
	enabled: boolean;
	/** Swap the page's albumId / artistId for those of the track playing, when it's opened */
	follow?: boolean;
	/** Title of the section the page was found under, to update its address when TIDAL changes it */
	source?: string;
};

export type PageLink = { label: string; path: string };

// The Home section of "My Most Listened" mixes (monthly, yearly and all time)
export const MOST_LISTENED_PATH = "/home/pages/HISTORY_MIXES/view-all";
// An album page's "Related Artists" section, found on Damocles-fr's TIDAL. Its albumId follows the track playing.
export const RELATED_ARTISTS_PATH =
	"/view/pages/single-module-page/e6e3ff1b-d6c4-4773-88d0-0cf97ccfcb59/13/c0296e84-3a6d-475a-9e8a-caf39c2a14c4/1?albumId=579984288";

/** The plugin's page gathering TIDAL's "Because you listened to" sections */
export const BECAUSE_PAGE = "SidebarPlusBecause";
export const BECAUSE_PATH = `/not-found?${BECAUSE_PAGE}`;
/** TIDAL's Home sections "Because you listened to <album>", one page per album */
export const BECAUSE_SECTION = /\/home\/pages\/BECAUSE_YOU_LISTENED_TO_[A-Z_]+\/view-all/i;

export const DEFAULT_SHORTCUTS: Shortcut[] = [
	{ id: "favorite-artists", label: "Your favorite artists", path: "/home/pages/YOUR_FAVORITE_ARTISTS/view-all", icon: "star", enabled: true },
	{ id: "most-listened", label: "My most listened", path: MOST_LISTENED_PATH, icon: "chart", enabled: true },
	{ id: "new-albums", label: "Suggested new albums", path: "/home/pages/NEW_ALBUM_SUGGESTIONS/view-all", icon: "album", enabled: true },
	{ id: "because-you-listened", label: "Because you listened to", path: BECAUSE_PATH, icon: "sparkle", enabled: true },
	{ id: "related-artists", label: "Related artists", path: RELATED_ARTISTS_PATH, icon: "artists", enabled: true, follow: true, source: "related artists" },
];

/**
 * Where a page goes in the sidebar: what comes from your listening first, then what's made for you,
 * suggestions, pages about the track playing, and the rest. Pages of the same kind keep the order they were added in.
 */
const ORDER: [RegExp, number][] = [
	[/YOUR_FAVORITE_ARTISTS|favou?rite artists/i, 0],
	[/HISTORY_MIXES|most listened/i, 1],
	[/CONTINUE_LISTEN_TO|recently played/i, 2],
	[/DAILY_MIXES|custom mixes|my mixes/i, 10],
	[/RADIO|radio station/i, 11],
	[/NEW_ALBUM_SUGGESTIONS|new albums?/i, 20],
	[/ALBUM_RECOMMENDATIONS|albums you/i, 21],
	[/SidebarPlusBecause|BECAUSE_YOU_LISTENED_TO|because you listened/i, 22],
	[/RECOMMENDED_USERS_PLAYLISTS|playlists you/i, 23],
	[/SUGGEST|RECOMMEND|for you|you.ll (love|enjoy|like)/i, 24],
	[/related|fans also like|similar/i, 30],
];
const FOLLOW_RANK = 31;
const OTHER_RANK = 40;
export const rankOf = (shortcut: Pick<Shortcut, "path" | "label" | "follow">) => {
	const text = `${shortcut.path} ${shortcut.label}`;
	for (const [pattern, rank] of ORDER) if (pattern.test(text)) return rank;
	return shortcut.follow ? FOLLOW_RANK : OTHER_RANK;
};
const ordered = (shortcuts: Shortcut[]) =>
	shortcuts
		.map((shortcut, index) => ({ shortcut, index }))
		.sort((a, b) => rankOf(a.shortcut) - rankOf(b.shortcut) || a.index - b.index)
		.map(({ shortcut }) => shortcut);

/** Version of the built in shortcuts, to update the list of people who installed an older one */
const SHORTCUTS_VERSION = 3;

export const storage = await ReactiveStore.getPluginStorage("SidebarPlus", {
	/** "History" entry in the sidebar, opening the plugin's list of played tracks */
	history: true,
	/** Seconds a track must play before it counts as played */
	historyMinSeconds: 10,
	/** Oldest plays are dropped past this many */
	historyLimit: 5_000,
	shortcuts: DEFAULT_SHORTCUTS,
	// 0.1.0 had no version: new installs go through the update too, it changes nothing for them
	shortcutsVersion: 1,
	hideStudio: true,
	hidePurchases: true,
	renameProfiles: true,
	/** Pages behind the "View all" links seen in TIDAL, offered as shortcuts */
	discovered: [] as PageLink[],
});

/**
 * A plain copy. Values read from the storage are live proxies: put back in it as they are, they can't be saved
 * (IndexedDB can't copy a proxy) and every later change of every setting is lost with them.
 */
export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const setShortcuts = (shortcuts: Shortcut[]) => (storage.shortcuts = plain(ordered(shortcuts)));
export const setDiscovered = (pages: PageLink[]) => (storage.discovered = plain(pages));

// Saved by 0.1.0 with proxies inside: rewritten as plain values so they save again
setShortcuts(storage.shortcuts);
setDiscovered(storage.discovered);

if (storage.shortcutsVersion < SHORTCUTS_VERSION) {
	const kept = storage.shortcuts.filter(
		(shortcut) =>
			// 0.1.0's "Recently played" (TIDAL's CONTINUE_LISTEN_TO) showed suggestions, not what was played: History does that
			shortcut.id !== "recently-played" &&
			// One entry per album of "Because you listened to" was hard to follow: they're all on one page now
			!BECAUSE_SECTION.test(shortcut.path),
	);
	const missing = DEFAULT_SHORTCUTS.filter((builtIn) => !kept.some((shortcut) => shortcut.id === builtIn.id || shortcut.path === builtIn.path));
	setShortcuts([...kept, ...missing]);
	storage.shortcutsVersion = SHORTCUTS_VERSION;
}

const listeners = new Set<() => void>();
/** Runs `listener` whenever a setting changes from the settings page */
export const onSettingsChange = (listener: () => void) => {
	listeners.add(listener);
	return () => void listeners.delete(listener);
};
export const settingsChanged = () => {
	for (const listener of listeners) listener();
};
