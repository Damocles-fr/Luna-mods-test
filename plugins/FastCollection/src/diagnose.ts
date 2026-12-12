import { redux } from "@luna/lib";

import { collectionLinksState } from "./collectionLinks";
import { loadLog, snapshot, tidalFavoriteCount } from "./favorites";
import { nativePageState, navLog } from "./navigation";
import { pageLayoutState } from "./pageLayout";
import { nativeLayoutState } from "./nativeLayout";
import { nativeToggleState } from "./viewToggle";
import { storage, type Kind } from "./storage";

const MAX_TEXT = 60;
const MAX_REPORT = 30_000;

const short = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text);

const describeElement = (element: Element) => {
	const attributes = [...element.attributes]
		.filter(({ name }) => ["class", "href", "role", "id", "title"].includes(name) || name.startsWith("data-") || name.startsWith("aria-"))
		.map(({ name, value }) => `${name}="${short(value)}"`);
	const text = element.childElementCount === 0 ? (element.textContent ?? "").trim() : "";
	return `<${element.tagName.toLowerCase()}${attributes.length > 0 ? " " + attributes.join(" ") : ""}>${text ? ` "${short(text)}"` : ""}`;
};

/** An element and its parents, to see how TIDAL draws a link */
const ancestry = (element: Element, depth = 4) => {
	const lines: string[] = [];
	for (let current: Element | null = element, level = 0; current && level < depth; current = current.parentElement, level++)
		lines.push(`${"  ".repeat(level)}${describeElement(current)}`);
	return lines;
};

const describeList = (kind: Kind) => {
	const { items, loading, at, error, total } = snapshot(kind);
	return `${kind}: ${items.length} in the list${total !== undefined && total !== items.length ? ` (TIDAL said ${total})` : ""}, TIDAL's store has ${tidalFavoriteCount(kind) ?? "?"}, ${loading ? "loading" : "idle"}, loaded ${at ? new Date(at).toLocaleString() : "never"}${error ? `, error: ${error}` : ""}`;
};

/** What the plugin sees, to paste when something doesn't work */
export const diagnose = () => {
	const state = redux.store.getState() as any;
	const links = [...document.querySelectorAll(`a[href*="my-collection"]`)];
	const albums = snapshot("albums").items;
	const lines = [
		"Fast Collection diagnostic",
		`app: ${navigator.userAgent}`,
		`page: ${location.pathname}${location.search}`,
		`session: user ${state.session?.userId !== undefined ? "found" : "missing"}, country ${state.session?.countryCode ?? "?"}`,
		"",
		"## Plugin",
		`settings: ${JSON.stringify({
			albumsList: storage.albumsList,
			artistsList: storage.artistsList,
			images: storage.images,
			compactGrid: storage.compactGrid,
			albumSort: storage.albumSort,
			artistSort: storage.artistSort,
			albumType: storage.albumType,
		})}`,
		describeList("albums"),
		describeList("artists"),
		`first album: ${albums[0] ? JSON.stringify(albums[0]).slice(0, 400) : "none"}`,
		"",
		"## Loading",
		...(loadLog.length > 0 ? loadLog : ["nothing yet"]),
		"",
		"## Pages opened",
		...(navLog.length > 0 ? navLog : ["nothing yet"]),
		"",
		`## Links to Collection pages (${links.length})`,
		collectionLinksState.line,
		"",
		...links.slice(0, 3).flatMap((link) => [...ancestry(link), ""]),
		"## Plugin's page in TIDAL's window",
		...pageLayoutState.lines,
		"",
		"## TIDAL's grid page (last time it was shown)",
		`List / Grid switch: ${nativeToggleState.line}`,
		...nativeLayoutState.lines,
		...nativePageState.lines,
	];
	const report = lines.join("\n");
	return report.length > MAX_REPORT ? `${report.slice(0, MAX_REPORT)}\n…` : report;
};
