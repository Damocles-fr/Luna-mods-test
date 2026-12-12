import { type LunaUnloads } from "@luna/core";
import { observe, redux, safeTimeout } from "@luna/lib";

import { storage, type PageLink } from "./storage";

/** Opens a TIDAL page, as TIDAL's own links do */
export const navigate = (path: string) => {
	const url = new URL(path, location.origin);
	redux.actions["router/PUSH"]({ pathname: url.pathname, search: url.search.replace(/^\?/, ""), replace: false });
};

export const currentPath = () => location.pathname + location.search;

/** Same page, ignoring a trailing slash and the case */
export const samePath = (a: string, b: string) => a.replace(/\/+$/, "").toLowerCase() === b.replace(/\/+$/, "").toLowerCase();

// Luna's own pages (settings, plugin pages) open as /not-found?<name>
const isLunaPage = (path: string) => path.startsWith("/not-found");

/** The last TIDAL page shown before the settings, offered as a shortcut */
export let lastPage: PageLink | undefined;

const MAX_DISCOVERED = 40;
// "View all" pages of items (an artist's albums...) are no use as shortcuts
const ITEM_PAGE = /\/(artist|album|playlist|mix|track|video|profile|user)s?\//i;

/** The section title next to a "View all" link: the nearest heading above it */
const sectionTitle = (link: Element) => {
	let element: Element | null = link;
	for (let depth = 0; element && depth < 6; depth++, element = element.parentElement) {
		const heading = element.querySelector("h1, h2, h3");
		const text = heading?.textContent?.trim();
		if (text) return text;
	}
	return undefined;
};

const pageTitle = () => document.querySelector("main h1, #main h1")?.textContent?.trim() || document.title.replace(/\s*[|–-]\s*TIDAL.*$/i, "").trim();

const remember = (link: PageLink) => {
	const known = storage.discovered.find((page) => samePath(page.path, link.path));
	if (known?.label === link.label) return;
	storage.discovered = [...storage.discovered.filter((page) => !samePath(page.path, link.path)), link].slice(-MAX_DISCOVERED);
};

export const watchPages = (unloads: LunaUnloads) => {
	redux.intercept("router/NAVIGATED", unloads, ({ path, search }) => {
		const full = `${path}${search ?? ""}`;
		if (isLunaPage(full)) return;
		lastPage = { label: full, path: full };
		// The page's title once it's drawn
		safeTimeout(
			unloads,
			() => {
				if (lastPage?.path === full && samePath(currentPath(), full)) lastPage = { label: pageTitle() || full, path: full };
			},
			1_500,
		);
	});

	// Home's sections ("Recently played", "My Most Listened"...) link their full page with "View all"
	observe<HTMLAnchorElement>(unloads, `a[data-test="view-all-link"], a[href*="/view-all"]`, (link) => {
		const href = link.getAttribute("href");
		// Not the sidebar's links (ours open these pages too)
		if (!href?.startsWith("/") || ITEM_PAGE.test(href) || link.closest(`[data-test="main-layout-sidebar-wrapper"], aside#sidebar`)) return;
		// The section is drawn a moment after its link
		safeTimeout(unloads, () => remember({ label: sectionTitle(link) ?? href, path: href }), 500);
	});
};
