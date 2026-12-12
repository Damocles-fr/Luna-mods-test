import { redux } from "@luna/lib";

import { CARD, cardAlbumId, cardTitleLine } from "./albums";
import { albumTopTrack, artistTopAlbum, artistTopTrack, stats } from "./data";
import { MARK } from "./meter";
import { currentPage } from "./page";
import { storage } from "./storage";
import { ARTIST, DURATION, isTrackRow, ROW, rowLayout, rowTrackId, TITLE } from "./tracks";
import { events, unloads } from "./unloads";

const MAX_TEXT = 50;
const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describe = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => ["class", "role", "title"].includes(name) || name.startsWith("data-") || name.startsWith("aria-"))
		.filter(({ name }) => name !== "data-pm-key")
		.map(({ name, value }) => `${name}="${short(value)}"`);
	const { width, height } = element.getBoundingClientRect();
	const style = getComputedStyle(element);
	const layout = style.display.includes("grid")
		? ` grid(${short(style.gridTemplateColumns)})`
		: style.display.includes("flex")
			? ` flex(${style.flexDirection})`
			: ` ${style.display}`;
	const own = [...element.childNodes]
		.filter((node) => node.nodeType === Node.TEXT_NODE)
		.map((node) => node.textContent?.trim())
		.join(" ")
		.trim();
	return `<${element.tagName.toLowerCase()}${attributes.length ? " " + attributes.join(" ") : ""}> ${Math.round(width)}x${Math.round(height)}${layout}${own ? ` "${short(own)}"` : ""}`;
};

/** An element and its children, a few levels down */
const tree = (element: Element, depth: number, indent = "  "): string[] => {
	const lines = [`${indent}${describe(element)}`];
	if (depth > 0) for (const child of [...element.children].slice(0, 12)) lines.push(...tree(child, depth - 1, indent + "  "));
	return lines;
};

/** The prop names of the React components above an element, to find where TIDAL keeps a row's track */
const propsSummary = (element: Element) => {
	const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
	let fiber = key ? (element as any)[key] : undefined;
	const parts: string[] = [];
	for (let depth = 0; fiber && depth < 12; depth++, fiber = fiber.return) {
		const props = fiber.memoizedProps;
		if (!props || typeof props !== "object" || typeof fiber.type === "string") continue;
		const names = Object.keys(props).filter((name) => name !== "children").slice(0, 10);
		const item = props.item ?? props.track ?? props.data;
		parts.push(`${depth}:{${names.join(",")}}${item && typeof item === "object" ? ` item{${Object.keys(item).slice(0, 8).join(",")}}` : ""}`);
	}
	return parts.join(" ") || "none";
};

const ancestry = (element: Element, levels: number) => {
	const lines: string[] = [];
	for (let current = element.parentElement, level = 1; current && level <= levels; current = current.parentElement, level++)
		lines.push(`  ${"↑".repeat(level)} ${describe(current)}`);
	return lines;
};

/** What the plugin sees of the track lists and album covers of the page that is open */
const report = () => {
	const state = redux.store.getState();
	const content = state.content;
	const page = currentPage();
	const lines = [
		"Popularity Meter diagnostic",
		`TIDAL: ${navigator.userAgent}`,
		`Settings: ${JSON.stringify({ ...storage })}`,
		`Page: ${page.path}${location.search} (album ${page.albumId ?? "-"}, artist ${page.artistId ?? "-"})`,
		`Store: ${Object.keys(content.mediaItems ?? {}).length} tracks/videos, ${Object.keys(content.albums ?? {}).length} albums, country ${state.session?.countryCode}`,
		`Top on this page: album's track ${page.albumId ? albumTopTrack(page.albumId) : "-"}, artist's track ${page.artistId ? artistTopTrack(page.artistId) : "-"}, artist's album ${page.artistId ? artistTopAlbum(page.artistId) : "-"}`,
		`Lookups: ${JSON.stringify(stats)}`,
	];

	if (page.albumId) {
		const album = content.albums[page.albumId] as any;
		lines.push(`This album: ${album ? `"${short(album.title)}" popularity ${album.popularity} (${album.type})` : "not in the store"}`);
	}

	// Track list
	const rows = [...document.querySelectorAll(ROW)];
	lines.push("", `Track rows: ${rows.length} (with data-track-id: ${rows.filter((row) => row.hasAttribute("data-track-id")).length}), our cells: ${document.querySelectorAll(`[${MARK}="cell"]`).length}, our headers: ${document.querySelectorAll(`[${MARK}="header"]`).length}`);
	for (const row of rows.slice(0, 8)) {
		const id = rowTrackId(row);
		const item = id ? (content.mediaItems[id]?.item as any) : undefined;
		const layout = rowLayout(row);
		lines.push(
			`  #${id ?? "?"} "${short(item?.title ?? row.querySelector(TITLE)?.textContent ?? "")}" popularity ${item?.popularity ?? "not in store"} | layout: ${layout ? (layout.before ? "before Artist" : "after Title") : "NOT FOUND"} | title ${!!row.querySelector(TITLE)}, artist ${row.querySelectorAll(ARTIST).length}, duration ${!!row.querySelector(DURATION)}`,
		);
	}
	const kinds = ['div[data-test="tracklist-row"]', 'tr[data-test^="tracklist-row"]', "table", 'div[role="row"]', 'div[class*="_tableRow_"]', ".sp-row", "[data-track-id]", 'a[href*="/track/"]', '[class*="_contextColumn_"]'];
	lines.push(`  in the page: ${kinds.map((kind) => `${kind} ${document.querySelectorAll(`main ${kind}`).length}`).join(", ")}`);
	const missed = rows.find((row) => row.closest("main") && !rowLayout(row));
	if (missed) lines.push("", "First row without a place for the meter:", ...ancestry(missed, 3), ...tree(missed, 4));
	const loose = [...document.querySelectorAll('main a[href*="/track/"]')].find((link) => !link.closest(ROW));
	if (loose) lines.push("", "First track link outside any known row:", ...ancestry(loose, 8), `  ${describe(loose)}`);
	const firstTrackRow = rows.find((row) => isTrackRow(row));
	if (firstTrackRow) lines.push("", `First track row: id ${rowTrackId(firstTrackRow) ?? "NOT FOUND"}, React props: ${propsSummary(firstTrackRow)}`);
	if (rows[0]) {
		lines.push("", "First row:", ...ancestry(rows[0], 4), ...tree(rows[0], 3));
		const root = rows[0].closest('[aria-label="Tracklist"]');
		lines.push("", `Tracklist root: ${root ? describe(root) : "no [aria-label=Tracklist]"}`);
	}
	const headers = [...document.querySelectorAll('[role="columnheader"]')];
	lines.push("", `Column headers: ${headers.length}`);
	if (headers[0]?.parentElement) lines.push(...tree(headers[0].parentElement, 2));

	// Album cards
	const cards = [...document.querySelectorAll(CARD)];
	lines.push("", `Album cards: ${cards.length}, with a title line: ${cards.filter((card) => cardTitleLine(card)).length}, our meters: ${document.querySelectorAll(`[${MARK}="card"]`).length}, album links on page: ${document.querySelectorAll('a[href*="/album/"]').length}`);
	for (const card of cards.slice(0, 8)) {
		const id = cardAlbumId(card);
		const album = id ? (content.albums[id] as any) : undefined;
		lines.push(`  #${id ?? "?"} "${short(album?.title ?? "")}" popularity ${album?.popularity ?? "not in store"}, artist ${album?.artist?.id ?? "?"}`);
	}
	if (cards[0]) lines.push("", "First card:", ...tree(cards[0], 4));
	else {
		const link = document.querySelector('main a[href*="/album/"]');
		if (link) lines.push("", "No album card found. First album link:", ...ancestry(link, 6), `  ${describe(link)}`);
	}

	lines.push("", "Recent events:", ...(events.length ? events.map((event) => `  ${event}`) : ["  none"]));
	return lines.join("\n");
};

// Copy report is pressed in Luna's settings, which is a page of its own: the report of the page opened before is kept,
// taken a moment after the page settles, while browsing
const isSettings = () => location.search.includes("LunaSettings");
let lastReport: { at: string; text: string } | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastTaken = 0;
unloads.add(() => clearTimeout(timer));

/** Called after each update: keeps the report of the page being browsed */
export const noteForReport = () => {
	if (isSettings()) return;
	clearTimeout(timer);
	timer = setTimeout(
		() => {
			if (isSettings()) return;
			lastTaken = Date.now();
			lastReport = { at: new Date().toLocaleTimeString(), text: report() };
		},
		Math.max(1500, 4000 - (Date.now() - lastTaken)),
	);
};

/** What the plugin saw of the last page opened before the settings, to share when something doesn't work */
export const diagnose = () => {
	if (!isSettings()) return report();
	if (!lastReport) return `${report()}\n\nNo other page seen yet: open the page with the problem, wait 2 seconds, then come back here.`;
	return `Report of the last page opened (taken at ${lastReport.at}):\n${lastReport.text}`;
};
