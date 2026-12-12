import { playingArtists } from "./artists";
import { bioState } from "./bio";
import { storage } from "./storage";
import { BIO_TEST, CREDITS, CREDITS_PANEL, notShowing, tabState, viewState } from "./tab";
import { events } from "./unloads";

const MAX_TEXT = 60;

const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describeElement = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => ["class", "id", "role", "title", "type", "style"].includes(name) || name.startsWith("data-") || name.startsWith("aria-"))
		.map(({ name, value }) => `${name}="${short(value)}"`);
	const { width, height } = element.getBoundingClientRect();
	const text = element.children.length === 0 ? ` "${short(element.textContent?.trim() ?? "")}"` : "";
	return `<${element.tagName.toLowerCase()}${attributes.length > 0 ? " " + attributes.join(" ") : ""}> ${Math.round(width)}x${Math.round(height)}${text}`;
};

const ancestry = (element: Element, depth = 4) => {
	const lines: string[] = [];
	for (let current: Element | null = element, level = 0; current && level < depth; current = current.parentElement, level++) {
		const style = getComputedStyle(current);
		lines.push(`${"  ".repeat(level)}${describeElement(current)} overflow-y:${style.overflowY} display:${style.display}`);
	}
	return lines;
};

/** What the plugin sees of Now Playing, to share when something doesn't work */
export const diagnose = () => {
	const lines = [
		"Now Playing Bio diagnostic",
		`TIDAL: ${navigator.userAgent}`,
		`Settings: ${JSON.stringify({ ...storage })}`,
		`Bio pressed: ${tabState.active}${tabState.active ? `, ${notShowing() ?? "showing"}` : ""}, pressed classes: ${tabState.pressedClasses.join(" ") || "not learned yet"}`,
		`TIDAL's panel: ${JSON.stringify(viewState.view)}`,
		`Artists playing: ${playingArtists().map((artist) => `${artist.name} (${artist.id}${artist.main ? "" : ", featured"})`).join(", ") || "none"}`,
		`Last biography: ${bioState.last}`,
	];

	lines.push("", "Tabs:");
	const credits = document.querySelector(CREDITS);
	if (!credits) lines.push(`  ${CREDITS} not found (open Now Playing first)`);
	else for (const tab of credits.parentElement?.children ?? []) lines.push(`  ${describeElement(tab)}`);
	lines.push(`  Bio button in the page: ${document.querySelector(`[data-test="${BIO_TEST}"]`) ? "yes" : "no"}`);

	lines.push("", "Now Playing panels:");
	for (const panel of document.querySelectorAll(`[data-test^="now-playing-"]`)) lines.push(...ancestry(panel, 3).map((line) => `  ${line}`));

	lines.push("", "Credits panel:");
	const panel = document.querySelector(CREDITS_PANEL);
	if (!panel) lines.push("  not in the page");
	else {
		lines.push(...ancestry(panel).map((line) => `  ${line}`), "  Children of its parent:");
		for (const sibling of panel.parentElement?.children ?? []) lines.push(`    ${describeElement(sibling)}`);
	}
	const host = tabState.host;
	lines.push(`  Bio panel: ${host ? `${host.isConnected ? "in the page" : "detached"}, ${describeElement(host)}` : "none"}`);
	const scroller = host?.querySelector(".npb-scroll");
	if (scroller) lines.push(`  Bio scroll: ${scroller.clientHeight}px shown of ${scroller.scrollHeight}px`);

	lines.push("", "Recent events:", ...(events.length > 0 ? events.map((event) => `  ${event}`) : ["  none"]));
	return lines.join("\n");
};
