import { type LunaUnloads } from "@luna/core";
import { safeInterval } from "@luna/lib";
import type { Page } from "@luna/ui";

/** Where the plugin's last page opened sat in TIDAL's window, for the diagnostic report */
export const pageLayoutState = { lines: ["no plugin page opened yet"] };

const KEYS = ["display", "position", "justifyContent", "alignItems", "padding", "margin", "height"] as const;

const measure = (name: string) => {
	const page = document.querySelector(`#luna-page-${name} .sp-page`);
	const title = page?.querySelector("h1");
	if (!page || !title) return false;
	const main = document.querySelector("main");
	const lines = [`${name}: title ${Math.round(title.getBoundingClientRect().top - (main?.getBoundingClientRect().top ?? 0))}px below the top of TIDAL's main area`];
	for (let element: Element | null = page; element && element !== main?.parentElement; element = element.parentElement) {
		const style = getComputedStyle(element);
		const className = typeof element.className === "string" ? element.className.slice(0, 60) : "";
		lines.push(`  <${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${className ? ` class="${className}"` : ""}> top ${Math.round(element.getBoundingClientRect().top)}px; ${KEYS.map((key) => `${key}: ${style[key]}`).join("; ")}`);
	}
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
	// Measured once the page has been shown a moment (Luna opens it without TIDAL's navigation events)
	let measured = "";
	safeInterval(
		unloads,
		() => {
			const shown = pages.find(({ name }) => location.search === `?${name}`);
			if (!shown) return void (measured = "");
			if (measured !== shown.name && measure(shown.name)) measured = shown.name;
		},
		1_500,
	);
};
