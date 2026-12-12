/**
 * Switching between the list and TIDAL's grid keeps the page's main parts in place: the title, the List / Grid switch,
 * the filter field and the start of the albums. The list's places are measured on the list, and TIDAL's grid is moved
 * to the same places (narrower margins, less space above the grid).
 */

/** Places on the list, from the left, top and right of the area under TIDAL's top bar (px) */
export const listLayout = { left: 40, right: 40, title: 17, filter: 64, content: 120, measured: false };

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

/** The area under TIDAL's top bar, as it is when the page isn't scrolled */
export const contentBox = (element: Element) => {
	const main = mainOf(element);
	if (!main) return undefined;
	const box = main.getBoundingClientRect();
	const style = getComputedStyle(main);
	const left = box.left + main.clientLeft + parseFloat(style.paddingLeft);
	return {
		main,
		left,
		right: box.left + main.clientLeft + main.clientWidth - parseFloat(style.paddingRight),
		top: box.top + parseFloat(style.paddingTop) - scrollerOf(element, main).scrollTop,
	};
};

/** Measures the list's title, filter and first row */
export const measureList = (page: Element) => {
	const title = page.querySelector(".fc-header h1");
	const filter = page.querySelector(".fc-filter");
	const content = page.querySelector(".fc-columns");
	const area = contentBox(page);
	if (!title || !filter || !content || !area) return;
	const titleBox = title.getBoundingClientRect();
	if (titleBox.height === 0) return;
	listLayout.left = Math.round(titleBox.left - area.left);
	listLayout.right = Math.round(area.right - content.getBoundingClientRect().right);
	listLayout.title = Math.round(titleBox.top - area.top);
	listLayout.filter = Math.round(filter.getBoundingClientRect().top - area.top);
	listLayout.content = Math.round(content.getBoundingClientRect().top - area.top);
	listLayout.measured = true;
};

/** The highest parent of `element` (inside `root`) that doesn't hold `other` */
const blockOf = (element: Element, other: Element, root: Element) => {
	let block = element;
	while (block.parentElement && block.parentElement !== root && !block.parentElement.contains(other)) block = block.parentElement;
	return block as HTMLElement;
};

const MOVED_ATTR = "data-fast-collection-moved";
const MAX_SHIFT = 400;

/** Changes one margin by `delta`, remembering the page's own value to put it back */
const shift = (element: HTMLElement, side: "marginLeft" | "marginRight" | "marginTop", delta: number) => {
	if (Math.abs(delta) < 0.5) return 0;
	if (!element.hasAttribute(MOVED_ATTR)) element.setAttribute(MOVED_ATTR, element.getAttribute("style") ?? "");
	const current = parseFloat(getComputedStyle(element)[side]) || 0;
	const next = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, current + delta));
	element.style[side] = `${Math.round(next * 10) / 10}px`;
	return next - current;
};

/** Puts back TIDAL's own margins */
export const restoreNative = () => {
	for (const element of document.querySelectorAll<HTMLElement>(`[${MOVED_ATTR}]`)) {
		const style = element.getAttribute(MOVED_ATTR);
		if (style) element.setAttribute("style", style);
		else element.removeAttribute("style");
		element.removeAttribute(MOVED_ATTR);
	}
};

const describe = (element: Element | null | undefined, area: { left: number; top: number }) => {
	if (!element) return "not found";
	const box = element.getBoundingClientRect();
	return `${Math.round(box.left - area.left)},${Math.round(box.top - area.top)} ${Math.round(box.width)}x${Math.round(box.height)}`;
};

/** Moves TIDAL's grid page to the list's places; returns how far things still were */
export const alignNative = (title: HTMLElement) => {
	const area = contentBox(title);
	if (!area) return 0;
	const { main } = area;
	const container =
		(title.closest(`[data-test="page-title-container"]`) as HTMLElement | null) ??
		blockOf(title, main.querySelector(`[data-test="grid"]`) ?? title, main);
	const filter = main.querySelector<HTMLElement>(`input[data-test="playlist-filter-input"]`) ?? main.querySelector<HTMLElement>("input");
	const grid = main.querySelector<HTMLElement>(`[data-test="grid"]`);
	const before = `title ${describe(title, area)}, filter ${describe(filter, area)}, grid ${describe(grid, area)}`;

	let moved = 0;
	// Sides: the title starts and the grid ends where the list's do (TIDAL's margins can be paddings inside the block)
	moved += Math.abs(shift(container, "marginLeft", area.left + listLayout.left - title.getBoundingClientRect().left));
	const end = (grid ?? container).getBoundingClientRect().right;
	moved += Math.abs(shift(container, "marginRight", end - (area.right - listLayout.right)));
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
	nativeLayoutState.lines = [
		`list places (${listLayout.measured ? "measured" : "defaults"}): left ${listLayout.left}, right ${listLayout.right}, title ${listLayout.title}, filter ${listLayout.filter}, content ${listLayout.content}`,
		`TIDAL's grid before: ${before}`,
		`TIDAL's grid after: title ${describe(title, area)}, filter ${describe(filter, area)}, grid ${describe(grid, area)}`,
		`moved: ${[...document.querySelectorAll(`[${MOVED_ATTR}]`)].map((element) => `<${element.tagName.toLowerCase()} class="${String(element.className).slice(0, 40)}"> ${(element as HTMLElement).style.cssText.match(/margin[^;]*/g)?.join(", ") ?? ""}`).join(" | ")}`,
	];
	return moved;
};
