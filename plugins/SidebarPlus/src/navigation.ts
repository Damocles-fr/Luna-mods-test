import { type LunaUnloads } from "@luna/core";
import { MediaItem, observe, redux, safeTimeout, TidalApi } from "@luna/lib";

import { setShortcuts, storage, type PageLink, type Shortcut } from "./storage";

/** Opens a TIDAL page, as TIDAL's own links do */
export const navigate = (path: string) => {
	const url = new URL(path, location.origin);
	redux.actions["router/PUSH"]({ pathname: url.pathname, search: url.search.replace(/^\?/, ""), replace: false });
};

export const currentPath = () => location.pathname + location.search;

/** Same page, ignoring a trailing slash and the case */
export const samePath = (a: string, b: string) => a.replace(/\/+$/, "").toLowerCase() === b.replace(/\/+$/, "").toLowerCase();

const ITEM_PARAMS = ["albumId", "artistId"];

/** How the last shortcut that follows the track playing found its page, for the diagnostic report */
export const followState = { status: "not used yet" };

type AlbumPageModule = { id?: string; type?: string; title?: string; showMore?: { apiPath?: string } };
type AlbumPage = { rows?: { modules?: AlbumPageModule[] }[] };

const SECTION_PATH = /\/single-module-page\/[^/]+\/[^/]+\/([^/?]+)/;

/**
 * The address of an album page's section ("Related Albums"...) for another album, as TIDAL gives it on that album's page:
 * the ids in it are not the same for every album, and some albums don't have the section at all
 */
const sectionPathFor = async (path: string, albumId: string, label: string) => {
	const moduleId = path.match(SECTION_PATH)?.[1];
	if (moduleId === undefined) return undefined;
	const page = await TidalApi.fetch<AlbumPage>(`https://desktop.tidal.com/v1/pages/album?albumId=${albumId}&${TidalApi.queryArgs()}`);
	const modules = (page?.rows ?? []).flatMap((row) => row.modules ?? []).filter((module) => module.showMore?.apiPath?.includes("single-module-page"));
	// Same section, else the section of the same kind TIDAL titles the same way ("Related Albums")
	const known = modules.find((module) => module.showMore?.apiPath?.includes(moduleId));
	const kind = /artist/i.test(label) ? "ARTIST" : "ALBUM";
	const match =
		known ??
		modules.find((module) => module.id === moduleId) ??
		modules.find((module) => /related/i.test(module.title ?? "") && (module.type ?? "").includes(kind));
	if (match?.showMore?.apiPath === undefined) return { path: undefined, sections: modules.map((module) => module.title ?? module.type ?? "?").join(", ") };
	const apiPath = match.showMore.apiPath.replace(/^\/+/, "");
	const url = new URL(`/view/${apiPath.startsWith("pages/") ? apiPath : `pages/${apiPath}`}`, location.origin);
	if (!url.searchParams.has("albumId")) url.searchParams.set("albumId", albumId);
	return { path: url.pathname + url.search, title: match.title };
};

/** The page's address for the track playing: its album and artist in place of those the page was found with */
export const followedPath = async (path: string, label = path) => {
	const url = new URL(path, location.origin);
	const item = await MediaItem.fromPlaybackContext().catch(() => undefined);
	const tidalItem = item?.tidalItem as any;
	const ids: Record<string, unknown> = {
		albumId: tidalItem?.album?.id,
		artistId: tidalItem?.artists?.[0]?.id ?? tidalItem?.artist?.id,
	};
	if (ids.albumId === undefined) {
		followState.status = `${label}: no track playing, kept ${path}`;
		return path;
	}
	for (const param of ITEM_PARAMS) if (url.searchParams.has(param) && ids[param] !== undefined) url.searchParams.set(param, String(ids[param]));
	const guessed = url.pathname + url.search;
	if (!SECTION_PATH.test(path)) return guessed;
	try {
		const section = await sectionPathFor(path, String(ids.albumId), label);
		if (section?.path) {
			followState.status = `${label}: album ${ids.albumId} → "${section.title}" ${section.path}`;
			return section.path;
		}
		if (section) {
			// TIDAL has no such section for this album: its page is the closest thing
			followState.status = `${label}: album ${ids.albumId} has no such section (has: ${section.sections || "none"}), opened the album`;
			return `/album/${ids.albumId}`;
		}
	} catch (error) {
		followState.status = `${label}: album ${ids.albumId}, TIDAL's album page didn't load (${error instanceof Error ? error.message : String(error)}), guessed ${guessed}`;
		return guessed;
	}
	followState.status = `${label}: album ${ids.albumId}, guessed ${guessed}`;
	return guessed;
};

/** "More Albums by Luna Shadows" and "More Albums by Kae Tempest" are the same section */
export const sectionKey = (label: string) =>
	label
		.toLowerCase()
		.replace(/\s+by\s+.*$/, " by")
		.trim();

// Luna's own pages (settings, plugin pages) open as /not-found?<name>
const isLunaPage = (path: string) => path.startsWith("/not-found");

/** The last TIDAL page shown before the settings, for the diagnostic report */
export let lastPage: PageLink | undefined;

// "View all" pages of one item (an artist's albums...) are no use as shortcuts, those of an album page's sections are
const ITEM_PAGE = /^\/(artist|album|playlist|mix|track|video|profile|user)s?\//i;
const VIEW_ALL = `a[data-test="view-all-link"], a[href*="/view-all"], a[href*="/single-module-page/"]`;
const SECTION_PAGE = `a[href*="/single-module-page/"]`;
const SIDEBAR = `[data-test="main-layout-sidebar-wrapper"], aside#sidebar`;
const PLUGIN_PAGE = ".sp-page";

/** "NEW_ALBUM_SUGGESTIONS" in /home/pages/NEW_ALBUM_SUGGESTIONS/view-all reads "New album suggestions" */
const labelFromPath = (path: string) => {
	const name = path.match(/\/pages\/([A-Z0-9_]{3,})\//)?.[1];
	if (name === undefined) return undefined;
	const words = name.toLowerCase().replace(/_/g, " ");
	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The title of a "View all" link's section: the heading of the smallest block holding the link and no other "View all" */
const sectionTitle = (link: Element) => {
	let element: Element | null = link.parentElement;
	for (let depth = 0; element && depth < 8; depth++, element = element.parentElement) {
		if (element.querySelectorAll(VIEW_ALL).length > 1) return undefined;
		for (const heading of element.querySelectorAll(`h1, h2, h3, h4, [class*="title" i], [class*="header" i]`)) {
			const text = heading.textContent?.trim();
			if (text && !link.contains(heading) && !heading.contains(link) && !/^(view|show|see) all$/i.test(text)) return text;
		}
	}
	return undefined;
};

const pageTitle = () => document.querySelector("main h1, #main h1, main h2")?.textContent?.trim();

/** Shortcuts made from a section follow its new address (TIDAL changes the ids in it now and then) */
const refreshShortcuts = (link: PageLink) => {
	const key = sectionKey(link.label);
	let changed = false;
	const shortcuts = storage.shortcuts.map((shortcut): Shortcut => {
		if (!shortcut.follow || shortcut.source !== key) return shortcut;
		if (new URL(link.path, location.origin).pathname === new URL(shortcut.path, location.origin).pathname) return shortcut;
		changed = true;
		return { ...shortcut, path: link.path };
	});
	if (changed) setShortcuts(shortcuts);
};

export const watchPages = (unloads: LunaUnloads) => {
	redux.intercept("router/NAVIGATED", unloads, ({ path, search }) => {
		const full = `${path}${search ?? ""}`;
		if (isLunaPage(full)) return;
		const fallback = labelFromPath(full) ?? full;
		lastPage = { label: fallback, path: full };
		// The page's title once it's drawn
		safeTimeout(
			unloads,
			() => {
				if (lastPage?.path === full && samePath(currentPath(), full)) lastPage = { label: pageTitle() || fallback, path: full };
			},
			1_500,
		);
	});

	// Album pages' sections ("Related Artists", "More Albums by"...) link their full page: the shortcuts to them follow its address
	observe<HTMLAnchorElement>(unloads, SECTION_PAGE, (link) => {
		const href = link.getAttribute("href");
		// Not the sidebar's links, nor those of the plugin's pages (they open these pages too)
		if (!href?.startsWith("/") || ITEM_PAGE.test(href) || link.closest(SIDEBAR) || link.closest(PLUGIN_PAGE)) return;
		// The section is drawn a moment after its link
		safeTimeout(unloads, () => refreshShortcuts({ label: sectionTitle(link) ?? labelFromPath(href) ?? href, path: href }), 500);
	});
};
