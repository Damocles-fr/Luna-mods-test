import { type LunaUnloads } from "@luna/core";
import { safeInterval, StyleTag } from "@luna/lib";

import { storage } from "./storage";

/**
 * The Collection links of TIDAL's sidebar, in another order and without Videos or Mixes & Radio when chosen. Only CSS
 * (`order`, `display: none`): TIDAL's elements stay where TIDAL put them, so other plugins (Sidebar Plus hides Purchases
 * and renames Profiles) keep working on them.
 */

const LINK = `a[data-test^="sidebar-collection-"]`;
const ORDER_ATTR = "data-fast-collection-order";

/** Artists, Albums, Tracks, Playlists, Save for Later, Videos, Mixes & Radio (then Purchases, if it's shown) */
const ORDER = ["artists", "albums", "tracks", "playlists", "save-for-later", "videos", "mixes-and-radio", "purchases"];

/** For the diagnostic report */
export const collectionLinksState = { line: "Collection links not seen yet" };

const css = () => {
	const rules: string[] = [];
	if (storage.collectionOrder) {
		// A block that isn't laid out as a flex box or grid becomes a column, so `order` applies
		rules.push(`[${ORDER_ATTR}="block"] { display: flex !important; flex-direction: column !important; }`);
		rules.push(`[${ORDER_ATTR}] > ${LINK} { order: ${ORDER.length + 1}; }`);
		ORDER.forEach((name, index) => rules.push(`[${ORDER_ATTR}] > a[data-test="sidebar-collection-${name}"] { order: ${index + 1}; }`));
		// Whatever follows the links in the same block (rows added by other plugins…) stays after them
		rules.push(`[${ORDER_ATTR}] > ${LINK} ~ :not(${LINK}) { order: ${ORDER.length + 2}; }`);
	}
	const hidden: string[] = [];
	if (storage.hideVideos) hidden.push(`a[data-test="sidebar-collection-videos"]`);
	if (storage.hideMixes) hidden.push(`a[data-test="sidebar-collection-mixes-and-radio"]`);
	if (hidden.length) rules.push(`${hidden.join(", ")} { display: none !important; }`);
	return rules.join("\n");
};

let style: StyleTag | undefined;

/** Marks the block holding the links (TIDAL can draw the sidebar again) */
const mark = () => {
	const link = document.querySelector(LINK);
	const block = link?.parentElement;
	if (!block) {
		collectionLinksState.line = "Collection links not found";
		return;
	}
	if (!block.hasAttribute(ORDER_ATTR)) {
		const { display } = getComputedStyle(block);
		block.setAttribute(ORDER_ATTR, /flex|grid/.test(display) ? "native" : "block");
	}
	const shown = [...block.querySelectorAll<HTMLElement>(`:scope > ${LINK}`)]
		.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
		.filter((element) => element.getBoundingClientRect().height > 0)
		.map((element) => element.getAttribute("data-test")?.replace("sidebar-collection-", ""));
	collectionLinksState.line = `Collection links (${block.getAttribute(ORDER_ATTR)} block, ${getComputedStyle(block).display}): ${shown.join(", ")}`;
};

export const startCollectionLinks = (unloads: LunaUnloads) => {
	style = new StyleTag("FastCollection-links", unloads, css());
	mark();
	safeInterval(unloads, mark, 1_000);
	unloads.add(() => {
		for (const element of document.querySelectorAll(`[${ORDER_ATTR}]`)) element.removeAttribute(ORDER_ATTR);
	});
};

/** After a setting changed */
export const updateCollectionLinks = () => {
	if (style) style.css = css();
	mark();
};
