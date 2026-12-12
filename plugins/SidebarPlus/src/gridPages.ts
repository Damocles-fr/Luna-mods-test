import { type LunaUnloads } from "@luna/core";
import { observe, redux, safeInterval, StyleTag } from "@luna/lib";

import { onSettingsChange, storage } from "./storage";

/** TIDAL's Your Favorite Artists page (Home's section, "View all") */
const ARTISTS_PAGE = /^\/home\/pages\/YOUR_FAVORITE_ARTISTS\/view-all/i;
const GRID_ATTR = "data-sidebar-plus-grid";
const ARTISTS_ATTR = "data-sidebar-plus-artists";
const PLUGIN_PAGE = ".sp-page";
// TIDAL's grids of covers and pictures: <section class="_grid_…"> of <div class="_staticCell_…">
const GRIDS = `main [class*="_grid_"]`;
const CELLS = `main [class*="_staticCell_"]`;
const ROW_GAP = 12;
const COLUMN_GAP = 12;

const IMAGE_PARTS = ["img", `[class*="_imageContainer_"]`, `[class*="_imageWrapper_"]`, `[class*="image" i]`, `[class*="picture" i]`, `[class*="cover" i]`, `[class*="artwork" i]`];
// Doubled attributes: TIDAL's own rules load later and would win a tie
const GRID = `[${GRID_ATTR}][${GRID_ATTR}]`;
const ARTISTS = `[${ARTISTS_ATTR}][${ARTISTS_ATTR}]`;
// Artists' cards: on their page, and among albums and playlists (Recently Played), where TIDAL draws them smaller
const ARTIST_CARD = `${GRID} > * [class*="_artistVariant_"]`;
const inArtistCards = (selector: string) => `${ARTIST_CARD} ${selector}`;

/**
 * Grids of TIDAL's pages opened from the sidebar: rows only as tall as their cards (TIDAL gives every row the height
 * of its tallest kind of card). Artists' cards as wide as the others, without the frame drawn around their picture.
 * Your Favorite Artists: a set number of artists per row.
 */
const style = (perRow: number) => `
${GRID} { row-gap: ${ROW_GAP}px !important; grid-template-rows: none !important; grid-auto-rows: auto !important; align-items: start !important; }
${GRID} > * { height: auto !important; min-height: 0 !important; aspect-ratio: auto !important; align-self: start !important; padding-bottom: 0 !important; margin-bottom: 0 !important; }
${ARTISTS} { column-gap: ${COLUMN_GAP}px !important; grid-template-columns: repeat(${perRow}, minmax(0, 1fr)) !important; }
${ARTIST_CARD}, ${[`[class*="_imageContainer_"]`, `[class*="_imageWrapper_"]`, `[class*="_overlay_"]`, `[class*="_playButtonContainer_"]`, "img"].map(inArtistCards).join(", ")} { width: 100% !important; max-width: 100% !important; }
${[`[class*="_imageContainer_"]`, `[class*="_imageWrapper_"]`, "img"].map(inArtistCards).join(", ")} { height: auto !important; aspect-ratio: 1 / 1 !important; }
${[`[class*="_overlay_"]`, `[class*="_playButtonContainer_"]`].map(inArtistCards).join(", ")} { height: 100% !important; }
${IMAGE_PARTS.map(inArtistCards).join(", ")} { border: 0 !important; outline: 0 !important; box-shadow: none !important; }
${IMAGE_PARTS.flatMap((part) => [inArtistCards(`${part}::before`), inArtistCards(`${part}::after`)]).join(", ")} { border: 0 !important; outline: 0 !important; box-shadow: none !important; }
`;

// Set on the grid itself too: beats any rule of TIDAL's, and its own inline sizes
const INLINE: [string, string][] = [
	["grid-template-rows", "none"],
	["grid-auto-rows", "auto"],
	["row-gap", `${ROW_GAP}px`],
];
const setInline = (grid: HTMLElement) => {
	for (const [name, value] of INLINE) if (grid.style.getPropertyValue(name) !== value || grid.style.getPropertyPriority(name) !== "important") grid.style.setProperty(name, value, "important");
};
const removeInline = (grid: HTMLElement) => {
	for (const [name] of INLINE) grid.style.removeProperty(name);
};

/** What the plugin saw of the last grid page, for the diagnostic report */
export const gridState = { status: "no grid page opened yet", layout: [] as string[] };

const STYLE_KEYS = [
	"display",
	"position",
	"width",
	"height",
	"minHeight",
	"aspectRatio",
	"margin",
	"padding",
	"gap",
	"gridTemplateColumns",
	"gridTemplateRows",
	"gridAutoRows",
	"alignItems",
	"alignSelf",
	"border",
	"boxShadow",
	"borderRadius",
] as const;
const DEFAULTS: Record<string, string> = {
	minHeight: "auto",
	aspectRatio: "auto",
	margin: "0px",
	padding: "0px",
	gap: "normal",
	gridTemplateColumns: "none",
	gridTemplateRows: "none",
	gridAutoRows: "auto",
	alignItems: "normal",
	alignSelf: "auto",
	boxShadow: "none",
	borderRadius: "0px",
};

const describe = (element: Element, pseudo?: string) => {
	const style = getComputedStyle(element, pseudo);
	if (pseudo && style.content === "none") return undefined;
	const values = STYLE_KEYS.filter((key) => style[key] && style[key] !== DEFAULTS[key] && !(key === "border" && /^0px|none/.test(style[key])))
		.map((key) => `${key}: ${String(style[key]).slice(0, 120)}`)
		.join("; ");
	const className = typeof element.className === "string" ? element.className.slice(0, 80) : "";
	return `<${element.tagName.toLowerCase()}${pseudo ?? ""}${className ? ` class="${className}"` : ""}> ${values}`;
};

/** A grid's layout, down to its first card's picture */
const describeLayout = (grid: Element) => {
	const first = grid.firstElementChild;
	const second = [...grid.children].find((cell) => first && cell.getBoundingClientRect().top > first.getBoundingClientRect().top + 1);
	const rowStep = first && second ? Math.round(second.getBoundingClientRect().top - first.getBoundingClientRect().top) : undefined;
	const card = first?.firstElementChild;
	const lines: string[] = [
		`grid (${grid.childElementCount} cells): ${describe(grid)}`,
		`grid inline style: ${(grid.getAttribute("style") ?? "none").slice(0, 300)}`,
		`row step ${rowStep ?? "?"}px, first card ${card ? Math.round(card.getBoundingClientRect().height) : "?"}px tall`,
		"first cell:",
	];
	const walk = (element: Element, depth: number) => {
		if (lines.length > 30 || depth > 5 || element.tagName.toLowerCase() === "svg" || element.matches("button")) return;
		lines.push(`${"  ".repeat(depth + 1)}${describe(element)}`);
		const after = describe(element, "::after");
		if (after) lines.push(`${"  ".repeat(depth + 2)}${after}`);
		for (const child of element.children) walk(child, depth + 1);
	};
	if (grid.firstElementChild) walk(grid.firstElementChild, 0);
	return lines;
};

const clear = () => {
	for (const grid of document.querySelectorAll<HTMLElement>(`[${GRID_ATTR}]`)) removeInline(grid);
	for (const attr of [GRID_ATTR, ARTISTS_ATTR]) for (const element of document.querySelectorAll(`[${attr}]`)) element.removeAttribute(attr);
};

/** The page shown is one of the sidebar's shortcuts */
const isShortcutPage = () =>
	// Luna's own pages (settings, the plugin's) aren't TIDAL's
	location.pathname !== "/not-found" &&
	storage.shortcuts.some((shortcut) => shortcut.enabled && new URL(shortcut.path, location.origin).pathname.toLowerCase() === location.pathname.toLowerCase());

/** TIDAL's grids on the page: by their class, or as the parent of its cells */
const findGrids = () => {
	const grids = new Set<HTMLElement>();
	for (const grid of document.querySelectorAll<HTMLElement>(GRIDS)) if (!grid.closest(PLUGIN_PAGE) && getComputedStyle(grid).display === "grid" && grid.childElementCount > 1) grids.add(grid);
	for (const cell of document.querySelectorAll<HTMLElement>(CELLS)) if (cell.parentElement && !cell.closest(PLUGIN_PAGE)) grids.add(cell.parentElement);
	return [...grids];
};

let described: Element | undefined;
let describedTime = 0;
const tidy = () => {
	const artists = ARTISTS_PAGE.test(location.pathname);
	const compact = artists ? storage.compactArtists : storage.compactPages && isShortcutPage();
	if (!compact) return clear();
	const grids = findGrids();
	for (const element of document.querySelectorAll<HTMLElement>(`[${GRID_ATTR}]`))
		if (!grids.includes(element)) {
			removeInline(element);
			element.removeAttribute(GRID_ATTR);
			element.removeAttribute(ARTISTS_ATTR);
		}
	for (const grid of grids) {
		grid.setAttribute(GRID_ATTR, "");
		if (artists) grid.setAttribute(ARTISTS_ATTR, "");
		else grid.removeAttribute(ARTISTS_ATTR);
		setInline(grid);
	}
	if (grids.length === 0) return;
	gridState.status = `${location.pathname}: ${grids.length} grid${grids.length > 1 ? "s" : ""} compacted${artists ? `, ${storage.artistsPerRow} artists per row` : ""}`;
	// Again every few seconds: the page settles as its pictures load
	if (grids[0] !== described || Date.now() - describedTime > 3_000) {
		describedTime = Date.now();
		described = grids[0];
		gridState.layout = describeLayout(grids[0]);
	}
};

export const startGridPages = (unloads: LunaUnloads) => {
	const styleTag = new StyleTag("SidebarPlus-grids", unloads, style(storage.artistsPerRow));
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
	// Cells are drawn as the page loads and scrolls
	observe(unloads, CELLS, queueTidy);
	unloads.add(
		onSettingsChange(() => {
			styleTag.css = style(storage.artistsPerRow);
			queueTidy();
		}),
	);
	// TIDAL redraws its grids' sizes now and then
	safeInterval(unloads, queueTidy, 1_000);
	unloads.add(clear);
	queueTidy();
};
