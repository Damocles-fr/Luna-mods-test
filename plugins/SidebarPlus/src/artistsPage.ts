import { type LunaUnloads } from "@luna/core";
import { observe, redux, StyleTag } from "@luna/lib";

import { onSettingsChange, storage } from "./storage";

/** TIDAL's Your Favorite Artists page (Home's section, "View all") */
const PAGE = /^\/home\/pages\/YOUR_FAVORITE_ARTISTS\/view-all/i;
const GRID_ATTR = "data-sidebar-plus-artists";
const ROW_ATTR = "data-sidebar-plus-artists-row";
const CARD_ATTR = "data-sidebar-plus-artist";
const ARTIST_LINK = `a[href*="/artist/"]`;
const OUTSIDE = `[data-test="main-layout-sidebar-wrapper"], aside#sidebar, .sp-page`;
const MAX_LINKS = 60;

const IMAGE_PARTS = ["img", `[class*="image" i]`, `[class*="picture" i]`, `[class*="cover" i]`, `[class*="artwork" i]`, `[class*="avatar" i]`];
const inCard = (selector: string) => `[${CARD_ATTR}] ${selector}`;

/** Less space between the artists, and their pictures without the light frame TIDAL draws around them */
const STYLE = `
[${GRID_ATTR}] { row-gap: 12px !important; column-gap: 16px !important; }
[${ROW_ATTR}] { column-gap: 16px !important; margin-top: 0 !important; margin-bottom: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }
[${CARD_ATTR}] { margin-top: 0 !important; margin-bottom: 0 !important; }
${IMAGE_PARTS.map(inCard).join(", ")} { border: 0 !important; outline: 0 !important; box-shadow: none !important; }
${IMAGE_PARTS.flatMap((part) => [inCard(`${part}::before`), inCard(`${part}::after`)]).join(", ")} { border: 0 !important; outline: 0 !important; box-shadow: none !important; }
`;

/** What the plugin saw of the page the last time it was open, for the diagnostic report */
export const artistsState = { status: "not opened yet", layout: [] as string[] };

const artistId = (link: Element) => link.getAttribute("href")?.match(/\/artist\/(?:[^/?#]+\/)?(\d+)/)?.[1];

/** An artist's card: the largest block around its link holding no other artist */
const cardOf = (link: Element, id: string) => {
	let card = link;
	for (let parent = link.parentElement; parent && !parent.matches("main, #main, body"); parent = parent.parentElement) {
		if ([...parent.querySelectorAll(ARTIST_LINK)].some((other) => artistId(other) !== id)) break;
		card = parent;
	}
	return card;
};

const STYLE_KEYS = ["display", "position", "width", "height", "margin", "padding", "gap", "gridTemplateColumns", "gridAutoRows", "border", "outline", "boxShadow", "borderRadius", "backgroundColor"] as const;
const DEFAULTS: Record<string, string> = { margin: "0px", padding: "0px", gap: "normal", gridTemplateColumns: "none", gridAutoRows: "auto", outline: "none", boxShadow: "none", borderRadius: "0px", backgroundColor: "rgba(0, 0, 0, 0)" };

const describe = (element: Element, pseudo?: string) => {
	const style = getComputedStyle(element, pseudo);
	if (pseudo && style.content === "none") return undefined;
	const values = STYLE_KEYS.filter((key) => style[key] && style[key] !== DEFAULTS[key] && !(key === "border" && /^0px|none/.test(style[key])))
		.map((key) => `${key}: ${style[key]}`)
		.join("; ");
	const className = typeof element.className === "string" ? element.className.slice(0, 80) : "";
	return `<${element.tagName.toLowerCase()}${pseudo ?? ""}${className ? ` class="${className}"` : ""}> ${values}`;
};

/** The page's layout, from the grid down to the first artist's picture */
const describeLayout = (grid: Element, card: Element) => {
	const lines: string[] = ["around the grid:"];
	const ancestors: Element[] = [];
	for (let element = grid.parentElement; element && ancestors.length < 5 && !element.matches("body"); element = element.parentElement) ancestors.push(element);
	for (const element of ancestors.reverse()) lines.push(`  ${describe(element)}`);
	lines.push(`grid (${grid.childElementCount} children): ${describe(grid)}`);
	if (card.parentElement !== grid) lines.push(`row: ${describe(card.parentElement!)}`);
	lines.push("first artist:");
	const walk = (element: Element, depth: number) => {
		if (lines.length > 40 || depth > 8 || element.tagName.toLowerCase() === "svg") return;
		lines.push(`${"  ".repeat(depth + 1)}${describe(element)}`);
		for (const pseudo of ["::before", "::after"]) {
			const line = describe(element, pseudo);
			if (line) lines.push(`${"  ".repeat(depth + 2)}${line}`);
		}
		for (const child of element.children) walk(child, depth + 1);
	};
	walk(card, 0);
	return lines;
};

const clear = () => {
	for (const attr of [GRID_ATTR, ROW_ATTR, CARD_ATTR]) for (const element of document.querySelectorAll(`[${attr}]`)) element.removeAttribute(attr);
};

const mostCommon = <T>(items: T[]) => {
	const counts = new Map<T, number>();
	for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
	return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

let described: Element | undefined;
const tidy = () => {
	if (!PAGE.test(location.pathname)) return clear();
	const links = [...document.querySelectorAll(ARTIST_LINK)].filter((link) => !link.closest(OUTSIDE) && artistId(link)).slice(0, MAX_LINKS);
	const cards = new Map<string, Element>();
	for (const link of links) {
		const id = artistId(link)!;
		if (!cards.has(id)) cards.set(id, cardOf(link, id));
	}
	if (cards.size < 2) {
		artistsState.status = `opened, ${cards.size} artist found`;
		return;
	}
	const list = [...cards.values()];
	const parents = list.map((card) => card.parentElement!);
	const rowsLayout = new Set(parents).size > 1;
	// Cards straight in the grid, or in rows of a few cards
	const grid = rowsLayout ? mostCommon(parents.map((parent) => parent.parentElement!)) : parents[0];
	if (!grid) return;
	if (!storage.compactArtists) clear();
	else {
		grid.setAttribute(GRID_ATTR, "");
		for (const card of list) {
			card.setAttribute(CARD_ATTR, "");
			if (rowsLayout && card.parentElement?.parentElement === grid) card.parentElement.setAttribute(ROW_ATTR, "");
		}
	}
	artistsState.status = `opened, ${cards.size} artists shown, ${rowsLayout ? "in rows" : "in one grid"}${storage.compactArtists ? ", compacted" : ""}`;
	if (grid !== described) {
		described = grid;
		artistsState.layout = describeLayout(grid, list[0]);
	}
};

export const startArtistsPage = (unloads: LunaUnloads) => {
	new StyleTag("SidebarPlus-artists", unloads, STYLE);
	let queued = false;
	const queueTidy = () => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			tidy();
		});
	};
	redux.intercept("router/NAVIGATED", unloads, queueTidy);
	// Artists are drawn as the page loads and scrolls
	observe(unloads, ARTIST_LINK, queueTidy);
	unloads.add(onSettingsChange(queueTidy));
	unloads.add(clear);
	queueTidy();
};
