import { CARD } from "./albums";
import { albumTopTrack, artistTopTrack, trackScore } from "./data";
import { COLUMN_WIDTH, MARK, renderMeter, type Top } from "./meter";
import { currentPage } from "./page";
import { storage } from "./storage";

// TIDAL's track lists: album, playlist, mix, favorites, search (data-test="tracklist-row"), and the other lists that are
// built as table rows (artist's top tracks and their "View all", suggestions...), as QuickQueue finds them. Plus
// Sidebar Plus' History rows. Same anchors as other recent Luna plugins (TidalTags, TidalGenres, QuickQueue).
export const ROW =
	'div[data-test="tracklist-row"], tr[data-test^="tracklist-row"], div[role="row"], div[class*="_tableRow_"], .sp-row[data-track-id]';
export const TITLE =
	'[data-test="table-row-title"], [data-test="table-cell-title"], [class*="_titleColumn_"], [class*="_titleCell_"], [class*="_titleText_"]';
export const ARTIST = '[data-test="track-row-artist"], [data-test="table-cell-artist"], [class*="_artistColumn_"], [class*="_artistsInTrackCell_"]';
export const DURATION = '[data-test="duration"], [data-test="table-cell-duration"], [class*="_timeColumn_"], [class*="_durationColumn_"]';
// Other cells of a table row, when it has no Artist column: the title goes before them
const OTHER_CELL = '[class*="_albumColumn_"], [data-test="table-cell-album"]';
const CONTEXT = '[class*="_contextColumn_"]';
const TRACK_LINK = 'a[href*="/track/"]';
const HEADER = '[role="columnheader"], thead th';
const OURS = `[${MARK}]`;

const isId = (value: unknown): value is string | number => typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value));

// #region Track id
const reactFiber = (element: Element): any => {
	const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
	return key === undefined ? undefined : (element as any)[key];
};

const asTrackId = (value: any): string | undefined => {
	if (value === null || typeof value !== "object") return undefined;
	const wrapped = value.item ?? value.data;
	if (/^(track|video)s?$/i.test(String(value.type ?? value.itemType)) && isId(wrapped?.id)) return String(wrapped.id);
	if (isId(value.id) && ("trackNumber" in value || ("album" in value && "duration" in value))) return String(value.id);
	return undefined;
};

/** The track of a row: its data-track-id, or else the props React gave the row (some lists, like an artist's top tracks, have no id in the DOM) */
export const rowTrackId = (row: Element): string | undefined => {
	const id = row.getAttribute("data-track-id");
	if (isId(id)) return id;
	const link = row.querySelector(TRACK_LINK)?.getAttribute("href")?.match(/\/track\/(\d+)/)?.[1];
	if (link) return link;
	let fiber = reactFiber(row);
	for (let depth = 0; fiber && depth < 15; depth++, fiber = fiber.return) {
		const props = fiber.memoizedProps;
		if (!props || typeof props !== "object") continue;
		const found =
			asTrackId(props) ??
			asTrackId(props.track) ??
			asTrackId(props.item) ??
			asTrackId(props.item?.item) ??
			asTrackId(props.mediaItem?.item) ??
			asTrackId(props.data) ??
			asTrackId(props.dragItem) ??
			(isId(props.trackId) ? String(props.trackId) : undefined);
		if (found) return found;
	}
	return undefined;
};
// #endregion

// #region Layout
/** The child of `container` that holds `element` */
const childOf = (container: Element, element: Element) => {
	let current: Element | null = element;
	while (current && current.parentElement !== container) current = current.parentElement;
	return current ?? undefined;
};

const commonParent = (a: Element, b: Element) => {
	for (let parent = a.parentElement; parent; parent = parent.parentElement) if (parent.contains(b)) return parent;
	return undefined;
};

export type RowLayout = {
	/** The element holding the row's cells */
	cells: Element;
	/** Our cell goes right before this one (the Artist column), or right after `title` when there's no Artist column */
	before?: Element;
	title: Element;
};

/** Where the row's Title and Artist columns are */
export const rowLayout = (row: Element): RowLayout | undefined => {
	// Sidebar Plus' History: time, cover, title, album, duration
	if (row.matches(".sp-row")) {
		const title = row.querySelector(":scope > .sp-main");
		return title ? { cells: row, title, before: row.querySelector(":scope > .sp-album") ?? undefined } : undefined;
	}
	const albumCell = row instanceof HTMLTableRowElement ? row.querySelector(OTHER_CELL) : null;
	const title =
		row.querySelector(TITLE) ??
		row.querySelector(TRACK_LINK) ??
		// A table row without a known title cell: the cell before the album's
		(albumCell ? childOf(row, albumCell)?.previousElementSibling : undefined);
	if (!title) return undefined;
	// The artist of a track can also sit under its title, in the same column: that one isn't a column of its own
	for (const artist of row.querySelectorAll(ARTIST)) {
		if (title.contains(artist) || artist.contains(title) || artist.closest(OURS)) continue;
		const cells = commonParent(title, artist);
		if (!cells) continue;
		const titleCell = childOf(cells, title);
		const artistCell = childOf(cells, artist);
		if (!titleCell || !artistCell || titleCell === artistCell) continue;
		return { cells, title: titleCell, before: titleCell.compareDocumentPosition(artistCell) & Node.DOCUMENT_POSITION_FOLLOWING ? artistCell : undefined };
	}
	// Table rows: cells are the row's own children
	if (row instanceof HTMLTableRowElement) {
		const titleCell = childOf(row, title);
		return titleCell ? { cells: row, title: titleCell } : undefined;
	}
	// No Artist column: right after the title, in the row of cells that also holds the album, duration or "…" button
	for (const other of [row.querySelector(OTHER_CELL), row.querySelector(DURATION), row.querySelector(CONTEXT)]) {
		if (!other || other.contains(title) || title.contains(other)) continue;
		const cells = commonParent(title, other);
		const titleCell = cells && childOf(cells, title);
		if (cells && titleCell && titleCell !== childOf(cells, other)) return { cells, title: titleCell };
	}
	return undefined;
};
// #endregion

// #region Grid
// If TIDAL lays a row out as a CSS grid with fixed columns, the grid needs one more column for ours
const gridPatched = new Map<HTMLElement, string>();

const widenGrid = (container: Element, index: number) => {
	if (!(container instanceof HTMLElement) || gridPatched.has(container) || container.matches(".sp-row")) return;
	const style = getComputedStyle(container);
	if (!style.display.includes("grid")) return;
	const columns = style.gridTemplateColumns.split(" ").filter(Boolean);
	const children = [...container.children].filter((child) => !child.matches(OURS)).length;
	if (columns.length !== children) return;
	gridPatched.set(container, container.style.getPropertyValue("grid-template-columns"));
	columns.splice(index, 0, `${COLUMN_WIDTH}px`);
	container.style.setProperty("grid-template-columns", columns.join(" "), "important");
};

export const restoreGrids = () => {
	for (const [container, value] of gridPatched) {
		if (value) container.style.setProperty("grid-template-columns", value);
		else container.style.removeProperty("grid-template-columns");
	}
	gridPatched.clear();
};
// #endregion

// #region Header
const tracklistRoot = (row: Element) => {
	const table = row.closest("table");
	if (table) return table.querySelector(HEADER) ? table : undefined;
	const labelled = row.closest('[aria-label="Tracklist"]');
	if (labelled?.querySelector(HEADER)) return labelled;
	let current = row.parentElement;
	for (let depth = 0; current && depth < 12; depth++, current = current.parentElement) if (current.querySelector(HEADER)) return current;
	return undefined;
};

const makeHeader = (model: Element) => {
	const header = model.cloneNode(true) as HTMLElement;
	for (const element of [header, ...header.querySelectorAll("*")]) {
		element.removeAttribute("data-test");
		element.removeAttribute("tabindex");
		element.removeAttribute("aria-sort");
		element.removeAttribute("id");
	}
	header.querySelectorAll("svg, button, img").forEach((element) => element.remove());
	const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
	let first = true;
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (!node.textContent?.trim()) continue;
		node.textContent = first ? "Popularity" : "";
		first = false;
	}
	if (first) header.textContent = "Popularity";
	header.setAttribute(MARK, "header");
	header.title = "Popularity on TIDAL";
	return header;
};

/** Adds the "Popularity" column title above the list, in the same place as the rows' column */
const placeHeader = (row: Element, layout: RowLayout) => {
	const root = tracklistRoot(row);
	if (!root) return;
	const headers = [...root.querySelectorAll(HEADER)].filter((header) => !header.matches(OURS));
	const holder = headers[0]?.parentElement;
	if (!holder) return;
	const existing = holder.querySelector(`:scope > [${MARK}="header"]`);

	const artistHeader = headers.find((header) => /artist/i.test(header.className + (header.getAttribute("data-test") ?? "")));
	const titleHeader = headers.find((header) => /title/i.test(header.className + (header.getAttribute("data-test") ?? "")));
	let before: Element | null | undefined;
	if (layout.before && artistHeader) before = childOf(holder, artistHeader);
	else if (titleHeader) before = childOf(holder, titleHeader)?.nextElementSibling;
	else {
		// Same place as in the row, counted without our own cells
		const rowCells = [...layout.cells.children].filter((child) => !child.matches(OURS));
		const headerCells = [...holder.children].filter((child) => !child.matches(OURS));
		if (rowCells.length !== headerCells.length) return;
		before = headerCells[rowCells.indexOf(layout.title) + 1] ?? null;
	}
	if (before?.matches(OURS)) before = before.nextElementSibling;
	if (existing && existing.nextElementSibling === (before ?? null)) return;

	const model = titleHeader ?? artistHeader ?? headers[0];
	const header = existing ?? makeHeader(model);
	const index = [...holder.children].filter((child) => !child.matches(OURS)).indexOf(before as Element);
	widenGrid(holder, index === -1 ? holder.children.length : index);
	holder.insertBefore(header, before ?? null);
};
// #endregion

// #region Rows
const trackTop = (): Top | undefined => {
	if (storage.scale !== "relative") return undefined;
	const { albumId, artistId } = currentPage();
	if (albumId) {
		const score = albumTopTrack(albumId);
		return score === undefined ? undefined : { score, label: "the album's most popular track" };
	}
	if (artistId) {
		const score = artistTopTrack(artistId);
		return score === undefined ? undefined : { score, label: "the artist's most popular track" };
	}
	return undefined;
};

/** A row of tracks on the page: not a header, not a grid cell of album covers, not the play queue panel or suggestions under a playlist */
export const isTrackRow = (row: Element) =>
	!!row.closest("main") &&
	!row.closest('[data-test="media-table-suggested-items"]') &&
	!row.querySelector(HEADER) &&
	!row.querySelector(CARD) &&
	!row.parentElement?.closest(ROW);

export const removeTrackMeters = () => {
	document.querySelectorAll(`[${MARK}="cell"], [${MARK}="header"]`).forEach((element) => element.remove());
	restoreGrids();
};

/** Puts (or updates) the Popularity cell of every track row on the page */
export const updateRows = () => {
	if (!storage.tracks) return;
	const top = trackTop();
	for (const row of document.querySelectorAll(ROW)) {
		// Only the page's lists (not the play queue panel). Suggested tracks under a playlist aren't part of it, header rows aren't tracks
		if (!isTrackRow(row)) continue;
		const layout = rowLayout(row);
		if (!layout) continue;
		const id = rowTrackId(row);

		let cell = layout.cells.querySelector<HTMLElement>(`:scope > [${MARK}="cell"]`);
		if (!cell) {
			cell = document.createElement(layout.cells instanceof HTMLTableRowElement ? "td" : "div");
			cell.setAttribute(MARK, "cell");
		}
		const placed =
			cell.parentElement === layout.cells &&
			(layout.before ? cell.nextElementSibling === layout.before : cell.previousElementSibling === layout.title);
		if (!placed) {
			const index = [...layout.cells.children].filter((child) => !child.matches(OURS)).indexOf(layout.title) + 1;
			widenGrid(layout.cells, index);
			layout.cells.insertBefore(cell, layout.before ?? layout.title.nextSibling);
		}
		placeHeader(row, layout);

		if (!id) {
			renderMeter(cell, null, undefined, "Track");
			continue;
		}
		if (cell.dataset.pmTrack !== id) cell.dataset.pmTrack = id;
		renderMeter(cell, trackScore(id), top, "Track");
	}
};
// #endregion
