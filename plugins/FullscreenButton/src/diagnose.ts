import { ANCHOR, BUTTON_CLASS } from "./button";
import { events, isFullscreen, TOP_BAR } from "./fullscreen";
import { storage } from "./storage";

const MAX_TEXT = 60;

const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describeElement = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => ["class", "id", "role", "title", "type"].includes(name) || name.startsWith("data-") || name.startsWith("aria-"))
		.map(({ name, value }) => `${name}="${short(value)}"`);
	const { width, height } = element.getBoundingClientRect();
	return `<${element.tagName.toLowerCase()}${attributes.length > 0 ? " " + attributes.join(" ") : ""}> ${Math.round(width)}x${Math.round(height)}`;
};

const ancestry = (element: Element, depth = 5) => {
	const lines: string[] = [];
	for (let current: Element | null = element, level = 0; current && level < depth; current = current.parentElement, level++)
		lines.push(`${"  ".repeat(level)}${describeElement(current)}`);
	return lines;
};

/** What the plugin sees of the window, the top bar and the player bar, to share when something doesn't work */
export const diagnose = () => {
	const lines = [
		"Fullscreen Button diagnostic",
		`TIDAL: ${navigator.userAgent}`,
		`Settings: ${JSON.stringify({ ...storage })}`,
		"",
		`Fullscreen: ${isFullscreen()} (element: ${document.fullscreenElement ? describeElement(document.fullscreenElement) : "none"}, allowed: ${document.fullscreenEnabled})`,
		`Screen ${screen.width}x${screen.height} (available ${screen.availWidth}x${screen.availHeight}), window ${window.outerWidth}x${window.outerHeight}, page ${window.innerWidth}x${window.innerHeight}`,
		`--os-title-bar-height: "${getComputedStyle(document.documentElement).getPropertyValue("--os-title-bar-height").trim()}"`,
	];

	lines.push("", "Top bar:");
	const bars = [...document.querySelectorAll(TOP_BAR)];
	if (bars.length === 0) lines.push("  not found");
	for (const bar of bars.slice(0, 3)) lines.push(...ancestry(bar, 3).map((line) => `  ${line}`), `    display: ${getComputedStyle(bar).display}`);

	lines.push("", "Player bar:");
	const anchor = document.querySelector(ANCHOR);
	if (!anchor) lines.push(`  ${ANCHOR} not found`);
	else {
		lines.push(...ancestry(anchor).map((line) => `  ${line}`), "  Buttons in its row:");
		for (const sibling of anchor.parentElement?.children ?? []) lines.push(`    ${describeElement(sibling)}`);
	}
	const button = document.querySelector(`.${BUTTON_CLASS}`);
	lines.push(`  Our button: ${button ? describeElement(button) : "not in the page"}`);

	lines.push("", "Recent events:", ...(events.length > 0 ? events.map((event) => `  ${event}`) : ["  none"]));
	return lines.join("\n");
};
