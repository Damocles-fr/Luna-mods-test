import { lowercaseMiddle } from "./textLine";

/**
 * Switching between the list and TIDAL's grid keeps the page's main parts in place: the title, the List / Grid switch,
 * the filter field and the start of the albums. The list's places are measured on the list, and TIDAL's grid is moved
 * to the same places (narrower margins, less space above the grid).
 */

const MOVED_ATTR = "data-fast-collection-moved";
const MAX_SHIFT = 400;

/** Places on the list, from the left, top and right of the area under TIDAL's top bar (px) */
export const listLayout = { left: 40, right: 40, title: 17, filter: 64, content: 120, measured: false, rejected: "" };

/** What was measured and moved, for the diagnostic report */
export const nativeLayoutState = { lines: ["TIDAL's grid not adjusted yet"] };

export const mainOf = (element?: Element | null) =>
	(element?.closest("main") as HTMLElement | null) ?? document.querySelector<HTMLElement>("main#main, main");

/** The element that scrolls the page */
const scrollerOf = (element: Element, main: HTMLElement) => {
	for (let current: Element | null = element; current; current = current.parentElement) {
		const { overflowY } = getComputedStyle(current);
		if ((overflowY === "auto" || overflowY === "scroll" || current.scrollTop > 0) && current.scrollHeight > current.clientHeight) return current;
		if (current === main) break;
	}
	return main;
};

/** Space TIDAL keeps above its pages for the top bar (back / forward arrows), read on its own pages */
export let topBarSpace = 56;
export const readTopBarSpace = (main: HTMLElement) => {
	const space = parseFloat(getComputedStyle(main).paddingTop);
	if (space >= 30 && space <= 150) topBarSpace = space;
};

/**
 * The area under TIDAL's top bar, as it is when the page isn't scrolled. `ready` is false while the top bar's space is
 * missing (TIDAL and Luna swap the page's styles while it changes): nothing is measured or moved then
 */
export const contentBox = (element: Element) => {
	const main = mainOf(element);
	if (!main) return undefined;
	const box = main.getBoundingClientRect();
	const style = getComputedStyle(main);
	const left = box.left + main.clientLeft + parseFloat(style.paddingLeft);
	const paddingTop = parseFloat(style.paddingTop) || 0;
	return {
		main,
		left,
		right: box.left + main.clientLeft + main.clientWidth - parseFloat(style.paddingRight),
		top: box.top + Math.max(paddingTop, topBarSpace) - scrollerOf(element, main).scrollTop,
		ready: paddingTop >= topBarSpace - 1,
	};
};

/** Headings of the plugin's own pages (or any Luna page), which must never be taken for TIDAL's */
export const isPluginElement = (element: Element) => !!element.closest(`.fc-page, [id^="luna-page"], [data-fast-collection-page]`);

/** Measures the list's title, filter and first row */
export const measureList = (page: Element) => {
	const title = page.querySelector(".fc-header h1");
	const filter = page.querySelector(".fc-filter");
	const content = page.querySelector(".fc-columns");
	const area = contentBox(page);
	if (!title || !filter || !content || !area || !area.ready || title.closest(`[${MOVED_ATTR}]`)) return;
	const titleBox = title.getBoundingClientRect();
	if (titleBox.height === 0) return;
	const next = {
		left: Math.round(titleBox.left - area.left),
		right: Math.round(area.right - content.getBoundingClientRect().right),
		title: Math.round(titleBox.top - area.top),
		filter: Math.round(filter.getBoundingClientRect().top - area.top),
		content: Math.round(content.getBoundingClientRect().top - area.top),
	};
	// A page caught moving (or scrolled in a way not seen) gives odd places: keep the last good ones
	const sane =
		next.title >= 0 &&
		next.title <= 80 &&
		next.filter > next.title &&
		next.filter <= 200 &&
		next.content > next.filter &&
		next.content <= 300 &&
		next.left >= 0 &&
		next.left <= 200 &&
		next.right >= 0 &&
		next.right <= 200;
	if (!sane) {
		listLayout.rejected = `${next.left}, ${next.right}, ${next.title}, ${next.filter}, ${next.content}`;
		return;
	}
	Object.assign(listLayout, next, { measured: true });
};

/** The highest parent of `element` (inside `root`) that doesn't hold `other` */
const blockOf = (element: Element, other: Element, root: Element) => {
	let block = element;
	while (block.parentElement && block.parentElement !== root && !block.parentElement.contains(other)) block = block.parentElement;
	return block as HTMLElement;
};

/** Changes one margin by `delta`, remembering the page's own value to put it back */
const shift = (element: HTMLElement, side: "marginLeft" | "marginRight" | "marginTop", delta: number) => {
	if (Math.abs(delta) < 0.5) return 0;
	if (!element.hasAttribute(MOVED_ATTR)) element.setAttribute(MOVED_ATTR, element.getAttribute("style") ?? "");
	const current = parseFloat(getComputedStyle(element)[side]) || 0;
	const next = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, current + delta));
	element.style[side] = `${Math.round(next * 10) / 10}px`;
	return next - current;
};

/** Sets one style, remembering the page's own styles to put them back */
const setStyle = (element: HTMLElement, property: string, value: string) => {
	if (!element.hasAttribute(MOVED_ATTR)) element.setAttribute(MOVED_ATTR, element.getAttribute("style") ?? "");
	if (element.style.getPropertyValue(property) !== value || element.style.getPropertyPriority(property) !== "important")
		element.style.setProperty(property, value, "important");
};

const GRID_ATTR = "data-fast-collection-grid";
const CELL_ATTR = "data-fast-collection-cell";
/** Space between two rows of covers (TIDAL's is larger) */
const ROW_GAP = 8;
export const gridState = { line: "TIDAL's grid not compacted yet" };

/**
 * TIDAL's grid fills the list's width: as many columns as fit at about TIDAL's cover size (the covers get a little
 * smaller or larger rather than leaving a gap on the right), and less space between rows
 */
const compactCells = (grid: HTMLElement, width: number) => {
	if (width < 200) return;
	const style = getComputedStyle(grid);
	const gap = parseFloat(style.columnGap) || 16;
	if (!grid.hasAttribute(CELL_ATTR)) {
		const first = grid.firstElementChild?.getBoundingClientRect().width ?? 0;
		if (first < 60) return;
		grid.setAttribute(CELL_ATTR, String(Math.round(first)));
		gridState.line = `TIDAL's grid: ${style.display}, columns ${style.gridTemplateColumns.slice(0, 60)}, rows ${style.gridTemplateRows.slice(0, 40)}, gaps ${style.rowGap} / ${style.columnGap}, cell ${Math.round(first)}px`;
	}
	const cell = Number(grid.getAttribute(CELL_ATTR));
	const columns = Math.max(2, Math.round((width + gap) / (cell + gap)));
	const kind = style.display.includes("flex") ? "flex" : style.display.includes("grid") ? "grid" : "other";
	if (kind === "other") return;
	if (grid.getAttribute(GRID_ATTR) !== kind) grid.setAttribute(GRID_ATTR, kind);
	setStyle(grid, "width", `${Math.floor(width)}px`);
	setStyle(grid, "max-width", "none");
	setStyle(grid, "row-gap", `${ROW_GAP}px`);
	setStyle(grid, "--fc-cols", String(columns));
	setStyle(grid, "--fc-gap", `${gap}px`);
	if (kind === "grid") {
		setStyle(grid, "grid-template-columns", `repeat(${columns}, minmax(0, 1fr))`);
		setStyle(grid, "grid-auto-rows", "auto");
		setStyle(grid, "grid-template-rows", "none");
	}
	const cells = [...grid.children].slice(0, columns + 1).map((child) => child.getBoundingClientRect());
	const rowStep = cells.length > columns ? Math.round(cells[columns].top - cells[0].top) : 0;
	gridState.line = `${gridState.line.split(" → ")[0]} → ${columns} per row in ${Math.floor(width)}px, cells ${Math.round(cells[0]?.width ?? 0)}x${Math.round(cells[0]?.height ?? 0)}${rowStep ? `, rows every ${rowStep}px` : ""}`;
};

/** TIDAL's grid with the list's width: its cells and covers follow the columns */
export const GRID_STYLES = `
[${GRID_ATTR}][${GRID_ATTR}] > * { width: auto !important; min-width: 0 !important; max-width: none !important; margin-bottom: 0 !important; }
[${GRID_ATTR}="flex"][${GRID_ATTR}] > * { flex: 0 0 calc((100% - (var(--fc-cols) - 1) * var(--fc-gap)) / var(--fc-cols)) !important; }
[${GRID_ATTR}] [data-test="cell-cover"] { width: 100% !important; height: auto !important; aspect-ratio: 1 / 1; }
[${GRID_ATTR}] [data-test="cell-cover"] img, [${GRID_ATTR}] [data-test="cell-cover"] picture { width: 100% !important; height: 100% !important; object-fit: cover; }
[${GRID_ATTR}] [data-test="cell-cover"] div:not(:has(button)) { max-width: 100% !important; }
`;

/** Puts back TIDAL's own margins */
export const restoreNative = () => restoreInside(document);
export const restoreInside = (root: ParentNode) => {
	for (const element of root.querySelectorAll<HTMLElement>(`[${MOVED_ATTR}]`)) {
		const style = element.getAttribute(MOVED_ATTR);
		if (style) element.setAttribute("style", style);
		else element.removeAttribute("style");
		element.removeAttribute(MOVED_ATTR);
		element.removeAttribute(GRID_ATTR);
		element.removeAttribute(CELL_ATTR);
	}
};

const describe = (element: Element | null | undefined, area: { left: number; top: number }) => {
	if (!element) return "not found";
	const box = element.getBoundingClientRect();
	return `${Math.round(box.left - area.left)},${Math.round(box.top - area.top)} ${Math.round(box.width)}x${Math.round(box.height)}`;
};

/** TIDAL's buttons on the title's line ("…", sort) centered on the title's lowercase letters, as they look */
const centerTitleButtons = (title: HTMLElement, container: HTMLElement) => {
	const middle = lowercaseMiddle(title);
	const row = title.parentElement;
	if (middle === undefined || !row || !container.contains(row)) return "";
	const titleBox = title.getBoundingClientRect();
	const moved: string[] = [];
	for (const button of row.querySelectorAll<HTMLElement>("button")) {
		if (button.contains(title) || isPluginElement(button)) continue;
		const box = button.getBoundingClientRect();
		// Only buttons on the title's line
		if (box.height === 0 || box.bottom < titleBox.top || box.top > titleBox.bottom) continue;
		const current = parseFloat(button.style.translate.split(" ")[1] ?? "0") || 0;
		const next = Math.round((current + middle - (box.top + box.height / 2)) * 2) / 2;
		if (Math.abs(next) > 12) continue;
		if (Math.abs(next - current) > 0.3) setStyle(button, "translate", `0px ${next}px`);
		moved.push(`${String(button.className).slice(0, 30)} ${next}px`);
	}
	return moved.join(", ");
};

/** Moves TIDAL's grid page to the list's places; returns how far things still were */
export const alignNative = (title: HTMLElement) => {
	// Only TIDAL's own grid page, once its title block and grid are drawn and the top bar's space is back
	if (isPluginElement(title)) return 0;
	const area = contentBox(title);
	if (!area || !area.ready) return 0;
	const { main } = area;
	const container = title.closest<HTMLElement>(`[data-test="page-title-container"]`);
	if (!container || isPluginElement(container) || !main.contains(container)) return 0;
	const filter = main.querySelector<HTMLElement>(`input[data-test="playlist-filter-input"]`) ?? main.querySelector<HTMLElement>("input");
	const grid = main.querySelector<HTMLElement>(`[data-test="grid"]`);
	const before = `title ${describe(title, area)}, filter ${describe(filter, area)}, grid ${describe(grid, area)}`;

	let moved = 0;
	// Left: the title starts where the list's does (TIDAL's margins can be paddings inside the block)
	moved += Math.abs(shift(container, "marginLeft", area.left + listLayout.left - title.getBoundingClientRect().left));
	// Right: the grid ends where the list does, with as many covers per row as fit
	if (grid && container.contains(grid)) {
		setStyle(container, "max-width", "none");
		compactCells(grid, area.right - listLayout.right - grid.getBoundingClientRect().left);
	}
	// Title, then the filter field, then the grid, each at the list's height
	moved += Math.abs(shift(container, "marginTop", area.top + listLayout.title - title.getBoundingClientRect().top));
	if (filter && container.contains(filter)) {
		const block = blockOf(filter, title, container);
		if (!block.contains(title)) moved += Math.abs(shift(block, "marginTop", area.top + listLayout.filter - filter.getBoundingClientRect().top));
	}
	if (grid && container.contains(grid)) {
		const block = blockOf(grid, filter ?? title, container);
		if (!block.contains(title) && !(filter && block.contains(filter)))
			moved += Math.abs(shift(block, "marginTop", area.top + listLayout.content - grid.getBoundingClientRect().top));
	}
	const buttons = centerTitleButtons(title, container);
	nativeLayoutState.lines = [
		`list places (${listLayout.measured ? "measured" : "defaults"}): left ${listLayout.left}, right ${listLayout.right}, title ${listLayout.title}, filter ${listLayout.filter}, content ${listLayout.content}${listLayout.rejected ? ` (odd measure ignored: ${listLayout.rejected})` : ""}`,
		`TIDAL's grid before: ${before}`,
		`TIDAL's grid after: title ${describe(title, area)}, filter ${describe(filter, area)}, grid ${describe(grid, area)}`,
		gridState.line,
		`title line buttons moved: ${buttons || "none"}`,
		`moved: ${[...document.querySelectorAll(`[${MOVED_ATTR}]`)].map((element) => `<${element.tagName.toLowerCase()} class="${String(element.className).slice(0, 40)}"> ${(element as HTMLElement).style.cssText.match(/margin[^;]*/g)?.join(", ") ?? ""}`).join(" | ")}`,
	];
	return moved;
};
