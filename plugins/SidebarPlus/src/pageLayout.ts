import { type LunaUnloads } from "@luna/core";
import { safeInterval } from "@luna/lib";
import type { Page } from "@luna/ui";

/** Where the plugin's last page opened sat in TIDAL's window, for the diagnostic report */
export const pageLayoutState = { lines: ["no plugin page opened yet"] };

const HIDDEN_ATTR = "data-sidebar-plus-page-hidden";
const KEYS = ["display", "position", "justifyContent", "alignItems", "padding", "margin", "height"] as const;

const describe = (element: Element) => {
	const className = typeof element.className === "string" ? element.className.slice(0, 60) : "";
	return `<${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${className ? ` class="${className}"` : ""}>`;
};

/** Top of the area under TIDAL's top bar, in the same coordinates as getBoundingClientRect */
const contentTop = (main: HTMLElement) => main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingTop || "0");

/** Hides what TIDAL leaves next to our page in its "not found" block, so nothing pushes the page down */
const hideSiblings = (root: HTMLElement) => {
	for (const sibling of root.parentElement?.children ?? []) {
		if (sibling === root || !(sibling instanceof HTMLElement) || sibling.hasAttribute(HIDDEN_ATTR)) continue;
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

/** Pulls the page up by whatever space TIDAL's blocks leave above it, so its title sits where TIDAL's own titles do */
const pullUp = (root: HTMLElement) => {
	const main = root.closest("main");
	if (!main) return 0;
	root.style.marginTop = "0px";
	const gap = Math.round(root.getBoundingClientRect().top - contentTop(main));
	if (gap > 0) root.style.marginTop = `-${gap}px`;
	return Math.max(gap, 0);
};

const measure = (name: string, page: Page, pulled: number) => {
	const content = page.root.querySelector(".sp-page");
	const title = content?.querySelector("h1");
	if (!content || !title) return false;
	const main = page.root.closest("main");
	const top = main ? contentTop(main) : 0;
	const lines = [
		`${name}: title ${Math.round(title.getBoundingClientRect().top - top)}px below the top bar (gap of ${pulled}px above the page removed)`,
	];
	for (let element: Element | null = content; element && element !== main?.parentElement; element = element.parentElement) {
		const style = getComputedStyle(element);
		lines.push(`  ${describe(element)} top ${Math.round(element.getBoundingClientRect().top)}px; ${KEYS.map((key) => `${key}: ${style[key]}`).join("; ")}`);
	}
	const siblings = [...(page.root.parentElement?.children ?? [])].filter((element) => element !== page.root);
	lines.push(`  next to the page: ${siblings.map(describe).join(", ") || "nothing"}`);
	pageLayoutState.lines = lines;
	return true;
};

/**
 * The plugin's pages start at the top like TIDAL's: Luna shows them in the block of TIDAL's "not found" page, which
 * centers its message
 */
export const layoutPages = (unloads: LunaUnloads, pages: { name: string; page: Page }[]) => {
	for (const { page } of pages)
		Object.assign(page.pageStyles, { display: "block", justifyContent: "flex-start", alignItems: "stretch", padding: "0", margin: "0", height: "auto", minHeight: "0" });
	unloads.add(restoreSiblings);
	let shownName = "";
	let measured = false;
	const update = () => {
		const shown = pages.find(({ name, page }) => location.search === `?${name}` && page.root.isConnected);
		if (!shown) {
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
		const pulled = pullUp(shown.page.root);
		if (!measured) measured = measure(shown.name, shown.page, pulled);
	};
	safeInterval(unloads, update, 250);
};
