import { type LunaUnloads } from "@luna/core";
import { MediaItem, observe, redux, safeTimeout } from "@luna/lib";

import { iconFor } from "./icons";
import { setDiscovered, setShortcuts, storage, type PageLink, type Shortcut } from "./storage";

/** Opens a TIDAL page, as TIDAL's own links do */
export const navigate = (path: string) => {
	const url = new URL(path, location.origin);
	redux.actions["router/PUSH"]({ pathname: url.pathname, search: url.search.replace(/^\?/, ""), replace: false });
};

export const currentPath = () => location.pathname + location.search;

/** Same page, ignoring a trailing slash and the case */
export const samePath = (a: string, b: string) => a.replace(/\/+$/, "").toLowerCase() === b.replace(/\/+$/, "").toLowerCase();

/** Pages of an album or artist (Related Artists, More Albums by...) have its id in their address */
const ITEM_PARAMS = ["albumId", "artistId"];
export const canFollow = (path: string) => {
	const { searchParams } = new URL(path, location.origin);
	return ITEM_PARAMS.some((param) => searchParams.has(param));
};

/** The page's address for the track playing: its album and artist in place of those the page was found with */
export const followedPath = async (path: string) => {
	const url = new URL(path, location.origin);
	const item = await MediaItem.fromPlaybackContext().catch(() => undefined);
	const tidalItem = item?.tidalItem as any;
	const ids: Record<string, unknown> = {
		albumId: tidalItem?.album?.id,
		artistId: tidalItem?.artists?.[0]?.id ?? tidalItem?.artist?.id,
	};
	for (const param of ITEM_PARAMS) if (url.searchParams.has(param) && ids[param] !== undefined) url.searchParams.set(param, String(ids[param]));
	return url.pathname + url.search;
};

/** "More Albums by Luna Shadows" and "More Albums by Kae Tempest" are the same section */
export const sectionKey = (label: string) =>
	label
		.toLowerCase()
		.replace(/\s+by\s+.*$/, " by")
		.trim();

// Luna's own pages (settings, plugin pages) open as /not-found?<name>
const isLunaPage = (path: string) => path.startsWith("/not-found");

/** The last TIDAL page shown before the settings, offered as a shortcut */
export let lastPage: PageLink | undefined;

const MAX_DISCOVERED = 60;
// "View all" pages of one item (an artist's albums...) are no use as shortcuts, those of an album page's sections are
const ITEM_PAGE = /^\/(artist|album|playlist|mix|track|video|profile|user)s?\//i;
const VIEW_ALL = `a[data-test="view-all-link"], a[href*="/view-all"], a[href*="/single-module-page/"]`;
const SIDEBAR = `[data-test="main-layout-sidebar-wrapper"], aside#sidebar`;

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

const remember = (link: PageLink) => {
	refreshShortcuts(link);
	const key = sectionKey(link.label);
	// One entry per section: the newest album's "Related Artists" replaces the last one
	const others = storage.discovered.filter((page) => !samePath(page.path, link.path) && sectionKey(page.label) !== key);
	const known = storage.discovered.find((page) => samePath(page.path, link.path));
	if (known?.label === link.label && others.length === storage.discovered.length - 1) return;
	setDiscovered([...others, link].slice(-MAX_DISCOVERED));
};

/** A shortcut for a page, with a fitting icon, following the track playing when the page is an album's or artist's */
export const shortcutFor = (page: PageLink): Shortcut => {
	const follow = canFollow(page.path);
	return {
		id: `page-${Date.now()}`,
		// "More Albums by Luna Shadows" shows the albums of the artist playing
		label: follow ? page.label.replace(/\s+by\s+.*$/i, " by this artist") : page.label,
		path: page.path,
		icon: iconFor(page.path, page.label),
		enabled: true,
		follow: follow || undefined,
		source: follow ? sectionKey(page.label) : undefined,
	};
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

	// Sections of Home and of album pages ("My Most Listened", "Related Artists"...) link their full page
	observe<HTMLAnchorElement>(unloads, VIEW_ALL, (link) => {
		const href = link.getAttribute("href");
		// Not the sidebar's links (ours open these pages too)
		if (!href?.startsWith("/") || ITEM_PAGE.test(href) || link.closest(SIDEBAR)) return;
		// The section is drawn a moment after its link
		safeTimeout(unloads, () => remember({ label: sectionTitle(link) ?? labelFromPath(href) ?? href, path: href }), 500);
	});
};
