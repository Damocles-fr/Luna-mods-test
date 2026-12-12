import { type LunaUnloads } from "@luna/core";
import { safeInterval } from "@luna/lib";
import type { Page } from "@luna/ui";

import { measureList } from "./nativeLayout";

// Same approach as Sidebar Plus's plugin pages (plugins/SidebarPlus/src/pageLayout.ts)

/** Where the plugin's last page opened sat in TIDAL's window, for the diagnostic report */
export const pageLayoutState = { lines: ["no list opened yet"] };

const HIDDEN_ATTR = "data-fast-collection-page-hidden";
const KEYS = ["display", "position", "justifyContent", "alignItems", "padding", "margin", "height"] as const;

export const describeBox = (element: Element) => {
	const className = typeof element.className === "string" ? element.className.slice(0, 60) : "";
	return `<${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${className ? ` class="${className}"` : ""}>`;
};

/** Top of the area under TIDAL's top bar, in the same coordinates as getBoundingClientRect */
const contentTop = (main: HTMLElement) => main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingTop || "0");

/** Hides what TIDAL leaves next to our page in its "not found" block, so nothing pushes the page down */
const hideSiblings = (root: HTMLElement) => {
	for (const sibling of root.parentElement?.children ?? []) {
		if (sibling === root || !(sibling instanceof HTMLElement) || sibling.hasAttribute(HIDDEN_ATTR) || sibling.id.startsWith("luna-page-"))
			continue;
		sibling.setAttribute(HIDDEN_ATTR, sibling.style.display);
		sibling.style.setProperty("display", "none", "important");
	}
};
const restoreSiblings = () => {
	for (const sibling of document.querySelectorAll<HTMLElement>(`[${HIDDEN_ATTR}]`)) {
		sibling.style.display = sibling.getAttribute(HIDDEN_ATTR) ?? "";
		sibling.removeAttribute(HIDDEN_ATTR);
	}
};

/** Space TIDAL keeps above its pages for the top bar (back / forward arrows), read on TIDAL's own pages */
export let topBarSpace = 56;
const readTopBarSpace = () => {
	const main = document.querySelector<HTMLElement>("main#main, main");
	const space = main ? parseFloat(getComputedStyle(main).paddingTop) : 0;
	if (space >= 30 && space <= 150) topBarSpace = space;
};
/** Keeps that space on our pages: Luna clears the styles of the block it shows them in */
const keepTopBarSpace = (root: HTMLElement) => {
	const main = root.parentElement;
	if (!main || parseFloat(getComputedStyle(main).paddingTop) >= topBarSpace) return;
	main.style.setProperty("padding-top", `${topBarSpace}px`, "important");
};

const measure = (name: string, page: Page) => {
	const content = page.root.querySelector(".fc-page");
	const title = content?.querySelector("h1");
	if (!content || !title) return false;
	const main = page.root.closest("main");
	const top = main ? contentTop(main) : 0;
	const lines = [`${name}: title ${Math.round(title.getBoundingClientRect().top - top)}px below the top bar (${topBarSpace}px kept for it)`];
	for (let element: Element | null = content; element && element !== main?.parentElement; element = element.parentElement) {
		const style = getComputedStyle(element);
		lines.push(
			`  ${describeBox(element)} top ${Math.round(element.getBoundingClientRect().top)}px; ${KEYS.map((key) => `${key}: ${style[key]}`).join("; ")}`,
		);
	}
	const siblings = [...(page.root.parentElement?.children ?? [])].filter((element) => element !== page.root);
	lines.push(`  next to the page: ${siblings.map(describeBox).join(", ") || "nothing"}`);
	pageLayoutState.lines = lines;
	return true;
};

/**
 * The plugin's pages start at the top like TIDAL's: Luna shows them in the block of TIDAL's "not found" page, which
 * centers its message
 */
export const layoutPages = (unloads: LunaUnloads, pages: { name: string; page: Page }[]) => {
	for (const { page } of pages) Object.assign(page.pageStyles, { display: "block", justifyContent: "flex-start", alignItems: "stretch" });
	unloads.add(restoreSiblings);
	let shownName = "";
	let measured = false;
	const update = () => {
		const shown = pages.find(({ name, page }) => location.search === `?${name}` && page.root.isConnected);
		if (!shown) {
			if (!location.pathname.startsWith("/not-found")) readTopBarSpace();
			if (shownName) restoreSiblings();
			shownName = "";
			return;
		}
		if (shown.name !== shownName) {
			restoreSiblings();
			shownName = shown.name;
			measured = false;
		}
		hideSiblings(shown.page.root);
		keepTopBarSpace(shown.page.root);
		if (!measured) measured = measure(shown.name, shown.page);
		measureList(shown.page.root);
	};
	safeInterval(unloads, update, 250);
};
