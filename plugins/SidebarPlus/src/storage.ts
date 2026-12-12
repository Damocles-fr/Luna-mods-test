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

/** A TIDAL page and its title */
export type PageLink = { label: string; path: string };

/** The plugin's page of the playing artist's albums, EPs and singles */
export const DISCOGRAPHY_PAGE = "SidebarPlusDiscography";
export const DISCOGRAPHY_PATH = `/not-found?${DISCOGRAPHY_PAGE}`;

// 0.3 to 0.5 had a page of TIDAL's "Because you listened to" rows: dropped in 0.6
const OLD_BECAUSE_PATH = "/not-found?SidebarPlusBecause";
const OLD_BECAUSE_SECTION = /\/home\/pages\/BECAUSE_YOU_LISTENED_TO[A-Z0-9_-]*\/view-all/i;

const home = (module: string, search = "") => `/home/pages/${module}/view-all${search}`;
// An album page's sections. Same address for every album (checked on two albums), only albumId / artistId change:
// they follow the track playing.
const albumSection = (module: string, search: string) => `/view/pages/single-module-page/e6e3ff1b-d6c4-4773-88d0-0cf97ccfcb59/13/${module}/1?${search}`;

export type CatalogPage = Omit<Shortcut, "enabled"> & { group: string; desc: string; builtIn?: boolean };

/**
 * Every page Sidebar Plus offers, in sidebar order, most useful first: your listening and favorites, suggestions,
 * pages about the track playing, TIDAL's browsing pages (Decades first), then playlists, mixes and radio together.
 * Fixed, so the choice doesn't change from day to day.
 */
export const CATALOG: CatalogPage[] = [
	{ id: "favorite-artists", group: "Your listening", label: "Your Favorite Artists", path: home("YOUR_FAVORITE_ARTISTS"), icon: "star", builtIn: true, desc: "The artists you play the most" },
	{ id: "most-listened", group: "Your listening", label: "My Most Listened", path: home("HISTORY_MIXES"), icon: "chart", builtIn: true, desc: "Your My Most Listened mixes: this month, past months, all time" },
	{ id: "recently-played", group: "Your listening", label: "Recently Played", path: home("CONTINUE_LISTEN_TO"), icon: "recent", desc: "TIDAL's Recently played shelf (it mixes in suggestions)" },
	{ id: "forgotten-favorites", group: "Your listening", label: "Your Forgotten Favorites", path: home("FORGOTTEN_FAVORITES"), icon: "history", desc: "Music you loved and haven't played in a while" },
	{ id: "new-albums", group: "Suggestions", label: "Suggested New Albums", path: home("NEW_ALBUM_SUGGESTIONS"), icon: "album", builtIn: true, desc: "New releases picked for you" },
	{ id: "albums-you-enjoy", group: "Suggestions", label: "Albums You'll Enjoy", path: home("ALBUM_RECOMMENDATIONS"), icon: "album", desc: "Album recommendations" },
	{ id: "new-tracks", group: "Suggestions", label: "Suggested New Tracks", path: home("NEW_TRACK_SUGGESTIONS"), icon: "note", desc: "New tracks picked for you" },
	{ id: "related-artists", group: "Track playing", label: "Related Artists", path: albumSection("c0296e84-3a6d-475a-9e8a-caf39c2a14c4", "albumId=579984288"), icon: "artists", builtIn: true, follow: true, source: "related artists", desc: "Artists related to the track playing" },
	{ id: "related-albums", group: "Track playing", label: "Related Albums", path: albumSection("d788041e-3449-4d21-8137-4ae59a70cb3e", "albumId=22582148"), icon: "album", follow: true, source: "related albums", desc: "Albums related to the track playing" },
	{ id: "more-albums", group: "Track playing", label: "Artist Discography", path: DISCOGRAPHY_PATH, icon: "artist", desc: "Albums, then EPs and singles, of the artist playing" },
	{ id: "decades", group: "Browse", label: "Decades", path: "/view/pages/genre_decades", icon: "link", desc: "Music by decade" },
	{ id: "genres", group: "Browse", label: "Genres", path: "/view/pages/genre_page", icon: "link", desc: "All of TIDAL's genres" },
	{ id: "moods", group: "Browse", label: "Moods & Activities", path: "/view/pages/moods_page", icon: "link", desc: "Music by mood and activity" },
	{ id: "custom-mixes", group: "Playlists, mixes & radio", label: "Custom Mixes", path: home("DAILY_MIXES"), icon: "mix", desc: "Your daily mixes" },
	{ id: "top-playlists", group: "Playlists, mixes & radio", label: "Your Top Playlists", path: home("MY_PLAYLISTS"), icon: "playlist", desc: "The playlists you play the most" },
	{ id: "user-playlists", group: "Playlists, mixes & radio", label: "User Playlists You'll Love", path: home("RECOMMENDED_USERS_PLAYLISTS"), icon: "playlist", desc: "Playlists by other TIDAL users, picked for you" },
	{ id: "essentials", group: "Playlists, mixes & radio", label: "Essentials to Explore", path: home("SUGGESTED_ESSENTIAL_PLAYLISTS"), icon: "sparkle", desc: "Essential playlists picked for you" },
	{ id: "popular-playlists", group: "Playlists, mixes & radio", label: "Popular Playlists", path: home("POPULAR_PLAYLISTS"), icon: "playlist", desc: "Popular playlists on TIDAL" },
	{ id: "updated-playlists", group: "Playlists, mixes & radio", label: "Playlists Just Updated", path: home("STAFF_PICKS_PAGE_RECENTLY_UPDATED_PLAYLISTS", "?vibe=editorial"), icon: "playlist", desc: "TIDAL's editorial playlists updated lately" },
	{ id: "radio-stations", group: "Playlists, mixes & radio", label: "Personal Radio Stations", path: home("SUGGESTED_RADIOS_MIXES"), icon: "radio", desc: "Radio stations made from your listening" },
	{ id: "uploads-for-purchase", group: "Other", label: "Uploads for Purchase", path: home("UPLOAD_PAGE_PAYGATED_ALBUMS"), icon: "album", desc: "Albums uploaded by artists and sold on TIDAL" },
];

const toShortcut = ({ group: _group, desc: _desc, builtIn: _builtIn, ...page }: CatalogPage): Shortcut => ({ ...page, enabled: true });
export const shortcutOf = (id: string) => {
	const page = CATALOG.find((entry) => entry.id === id);
	return page && toShortcut(page);
};
export const DEFAULT_SHORTCUTS: Shortcut[] = CATALOG.filter((page) => page.builtIn).map(toShortcut);

/** The catalog page a shortcut is, also for those added by earlier versions (by address) */
export const catalogPageOf = (shortcut: Pick<Shortcut, "id" | "path">) => {
	// Luna's pages share /not-found: told apart by their search
	const address = (path: string) => {
		const url = new URL(path, "https://x");
		return (url.pathname === "/not-found" ? url.pathname + url.search : url.pathname).toLowerCase();
	};
	return CATALOG.find((page) => page.id === shortcut.id) ?? CATALOG.find((page) => address(page.path) === address(shortcut.path));
};

/** Sidebar order: the catalog's, then pages added by earlier versions in the order they were added */
export const rankOf = (shortcut: Pick<Shortcut, "id" | "path">) => {
	const page = catalogPageOf(shortcut);
	return page ? CATALOG.indexOf(page) : CATALOG.length;
};
const ordered = (shortcuts: Shortcut[]) =>
	shortcuts
		.map((shortcut, index) => ({ shortcut, index }))
		.sort((a, b) => rankOf(a.shortcut) - rankOf(b.shortcut) || a.index - b.index)
		.map(({ shortcut }) => shortcut);

/** Version of the built in shortcuts, to update the list of people who installed an older one */
const SHORTCUTS_VERSION = 8;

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
	/** The whole sidebar's scrollbar hidden (it still scrolls) */
	hideScrollbar: false,
	/** TIDAL's Your Favorite Artists page: less space, `artistsPerRow` artists per row */
	compactArtists: true,
	artistsPerRow: 6,
	/** Grid pages opened from the shortcuts: rows only as tall as their cards */
	compactPages: true,
});

/**
 * A plain copy. Values read from the storage are live proxies: put back in it as they are, they can't be saved
 * (IndexedDB can't copy a proxy) and every later change of every setting is lost with them.
 */
export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const setShortcuts = (shortcuts: Shortcut[]) => (storage.shortcuts = plain(ordered(shortcuts)));

// Saved by 0.1.0 with proxies inside: rewritten as plain values so it saves again
setShortcuts(storage.shortcuts);

if (storage.shortcutsVersion < SHORTCUTS_VERSION) {
	const kept = storage.shortcuts.filter(
		(shortcut) =>
			// 0.1.0's "Recently played" (TIDAL's CONTINUE_LISTEN_TO) showed suggestions, not what was played: History does that
			!(storage.shortcutsVersion < 2 && shortcut.id === "recently-played") &&
			// "Because you listened to": one entry per album (0.2), then a page of them (0.3 to 0.5), both dropped
			!OLD_BECAUSE_SECTION.test(shortcut.path) &&
			shortcut.id !== "because-you-listened" &&
			shortcut.path !== OLD_BECAUSE_PATH,
	);
	const missing = DEFAULT_SHORTCUTS.filter((builtIn) => !kept.some((shortcut) => shortcut.id === builtIn.id || shortcut.path === builtIn.path));
	// Pages get the catalog's current name and icon (also those added by address): "Related artists" > "Related Artists"
	const named = kept.map((shortcut) => {
		const page = catalogPageOf(shortcut);
		// The catalog's entry of the same id, or of the same page added by address (and following the same way)
		const same = page && (page.id === shortcut.id || !page.follow === !shortcut.follow);
		return same ? { ...toShortcut(page), enabled: shortcut.enabled } : shortcut;
	});
	setShortcuts([...named, ...(storage.shortcutsVersion < 3 ? missing : [])]);
	// The rows the "Because you listened to" page listed
	try {
		delete (storage as Record<string, unknown>).discovered;
	} catch {}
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
