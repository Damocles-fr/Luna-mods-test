import { type LunaUnloads } from "@luna/core";
import { safeInterval } from "@luna/lib";
import type { Page } from "@luna/ui";

import { measureList, readTopBarSpace, restoreInside, topBarSpace } from "./nativeLayout";

// Same approach as Sidebar Plus's plugin pages (plugins/SidebarPlus/src/pageLayout.ts)

const HIDDEN_ATTR = "data-fast-collection-page-hidden";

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

/** Keeps that space on our pages: Luna clears the styles of the block it shows them in */
const keepTopBarSpace = (root: HTMLElement) => {
	const main = root.parentElement;
	if (!main || parseFloat(getComputedStyle(main).paddingTop) >= topBarSpace) return;
	main.style.setProperty("padding-top", `${topBarSpace}px`, "important");
};

/**
 * The plugin's pages start at the top like TIDAL's: Luna shows them in the block of TIDAL's "not found" page, which
 * centers its message
 */
export const layoutPages = (unloads: LunaUnloads, pages: { name: string; page: Page }[]) => {
	for (const { page } of pages) Object.assign(page.pageStyles, { display: "block", justifyContent: "flex-start", alignItems: "stretch" });
	unloads.add(restoreSiblings);
	let shownName = "";
	const update = () => {
		const shown = pages.find(({ name, page }) => location.search === `?${name}` && page.root.isConnected);
		if (!shown) {
			const main = document.querySelector<HTMLElement>("main#main, main");
			if (main && !location.pathname.startsWith("/not-found")) readTopBarSpace(main);
			if (shownName) restoreSiblings();
			shownName = "";
			return;
		}
		if (shown.name !== shownName) {
			restoreSiblings();
			shownName = shown.name;
		}
		hideSiblings(shown.page.root);
		keepTopBarSpace(shown.page.root);
		// Nothing of TIDAL's grid adjustments may stay on the list
		restoreInside(shown.page.root);
		measureList(shown.page.root);
	};
	safeInterval(unloads, update, 250);
};
