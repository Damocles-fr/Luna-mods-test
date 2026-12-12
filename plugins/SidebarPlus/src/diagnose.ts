import { getRouter } from "@luna/lib";

import { discographyState } from "./DiscographyPage";
import { gridState } from "./gridPages";
import { pageLayoutState } from "./pageLayout";
import { history, sessionStart } from "./history";
import { followState, lastPage } from "./navigation";
import { sidebarRoot, sidebarState } from "./sidebar";
import { storage } from "./storage";

const MAX_TEXT = 60;
const MAX_REPORT = 30_000;
const MAX_ROUTES = 300;

const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describeElement = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => ["class", "href", "role", "id", "title"].includes(name) || name.startsWith("data-") || name.startsWith("aria-"))
		.map(({ name, value }) => `${name}="${short(value)}"`);
	const text = element.childElementCount === 0 ? (element.textContent ?? "").trim() : "";
	return `<${element.tagName.toLowerCase()}${attributes.length > 0 ? " " + attributes.join(" ") : ""}>${text ? ` "${short(text)}"` : ""}`;
};

/** The sidebar as a tree of its rows and labels, without the playlists list */
const describeSidebar = (root: Element) => {
	const lines: string[] = [];
	const walk = (element: Element, depth: number) => {
		if (depth > 14) return;
		const isLibrary = element.matches(`[data-test="sidebar-scrollable-nav"], nav[aria-label="Playlists"]`);
		const interesting =
			element.matches("a, button, nav, aside, h1, h2, h3, [role], [data-test], [id]") || (element.childElementCount === 0 && (element.textContent ?? "").trim() !== "");
		if (interesting && element.tagName.toLowerCase() !== "path") lines.push(`${"  ".repeat(depth)}${describeElement(element)}`);
		if (isLibrary) {
			lines.push(`${"  ".repeat(depth + 1)}(${element.querySelectorAll("a").length} playlist and folder links, not listed)`);
			return;
		}
		if (element.tagName.toLowerCase() === "svg") return;
		for (const child of element.children) walk(child, interesting ? depth + 1 : depth);
	};
	walk(root, 0);
	return lines;
};

const routePaths = () => {
	const router = getRouter();
	if (!router) return ["(TIDAL's router not found)"];
	const paths = new Set<string>();
	const walk = (routes: { path?: string; children?: any[] }[], parent: string) => {
		for (const route of routes) {
			const path = route.path === undefined ? parent : route.path.startsWith("/") ? route.path : `${parent.replace(/\/$/, "")}/${route.path}`;
			if (route.path !== undefined) paths.add(path);
			if (route.children) walk(route.children, path);
		}
	};
	walk(router.routes, "");
	return [...paths].sort().slice(0, MAX_ROUTES);
};

/** What the plugin sees of TIDAL's sidebar and pages, to paste when something doesn't work */
export const diagnose = () => {
	const root = sidebarRoot();
	const lines = [
		"Sidebar Plus diagnostic",
		`app: ${navigator.userAgent}`,
		`page: ${location.pathname}${location.search}`,
		`last TIDAL page: ${lastPage ? `${lastPage.label} (${lastPage.path})` : "none"}`,
		"",
		"## Plugin",
		`settings: ${JSON.stringify({
			history: storage.history,
			historyMinSeconds: storage.historyMinSeconds,
			hideStudio: storage.hideStudio,
			hidePurchases: storage.hidePurchases,
			renameProfiles: storage.renameProfiles,
			hideScrollbar: storage.hideScrollbar,
			compactArtists: storage.compactArtists,
			artistsPerRow: storage.artistsPerRow,
			compactPages: storage.compactPages,
		})}`,
		`shortcuts: ${storage.shortcuts.map((shortcut) => `${shortcut.enabled ? "on" : "off"} ${shortcut.label}${shortcut.follow ? " (follows)" : ""} → ${shortcut.path}`).join(" | ")}`,
		`last track recorded: ${history.plays.at(-1) ? `${history.plays.at(-1)!.title} at ${new Date(history.plays.at(-1)!.at).toLocaleString()}` : "none"}, session started ${new Date(sessionStart).toLocaleString()}`,
		`history: ${history.plays.length} plays, ${history.plays.filter((played) => played.at >= sessionStart).length} this session`,
		`row template: ${sidebarState.template}`,
		`rows added in: ${sidebarState.container}`,
		`hidden: ${sidebarState.hidden.join(" | ") || "nothing"}`,
		`renamed: ${sidebarState.renamed.join(" | ") || "nothing"}`,
		`height: ${sidebarState.height}`,
		`follow the track playing: ${followState.status}`,
		`artist discography: ${discographyState.status}`,
		`refresh icon: ${discographyState.icon}`,
		...pageLayoutState.lines.map((line) => `plugin page: ${line}`),
		"",
		"## Grid pages (Your Favorite Artists and the shortcuts' pages)",
		`status: ${gridState.status}`,
		...gridState.layout,
		"",
		"## Sidebar",
		...(root ? describeSidebar(root) : ["(sidebar not found)"]),
		"",
		"## TIDAL's pages (router paths)",
		...routePaths(),
	];
	const report = lines.join("\n");
	return report.length > MAX_REPORT ? `${report.slice(0, MAX_REPORT)}\n…` : report;
};
