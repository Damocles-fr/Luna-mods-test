import { type LunaUnloads } from "@luna/core";
import { redux, safeInterval, safeTimeout } from "@luna/lib";

import { alignNative, restoreNative } from "./nativeLayout";
import { listMode, setListMode, storage, type Kind } from "./storage";
import { createViewToggle, nativeTitle, placeOnNative } from "./viewToggle";

/** The plugin's two pages, opened as /not-found?<name> like every Luna page */
export const PAGES: Record<Kind, string> = { albums: "FastCollectionAlbums", artists: "FastCollectionArtists" };

/** TIDAL's own pages of favorite albums and artists */
const NATIVE: Record<Kind, RegExp> = {
	albums: /^\/my-collection\/albums\/?$/i,
	artists: /^\/my-collection\/artists\/?$/i,
};
export const nativePath = (kind: Kind) => `/my-collection/${kind}`;

export const kindOfPath = (path: string | null | undefined): Kind | undefined => {
	if (!path) return undefined;
	const { pathname } = new URL(path, location.origin);
	return (Object.keys(NATIVE) as Kind[]).find((kind) => NATIVE[kind].test(pathname));
};

export const kindOfPage = (search: string | undefined) =>
	(Object.keys(PAGES) as Kind[]).find((kind) => search?.replace(/^\?/, "") === PAGES[kind]);

// Recent page changes and what the plugin did, for the diagnostic report
export const navLog: string[] = [];
const log = (line: string) => {
	navLog.push(`${new Date().toLocaleTimeString()} ${line}`);
	if (navLog.length > 25) navLog.shift();
};

/** Opens the plugin's list */
export const openList = (kind: Kind, replace = false) => redux.actions["router/PUSH"]({ pathname: "/not-found", search: PAGES[kind], replace });

/** Opens TIDAL's grid, and keeps it as the view for this page */
export const openGrid = (kind: Kind) => {
	setListMode(kind, false);
	redux.actions["router/PUSH"]({ pathname: nativePath(kind), search: "", replace: false });
};

const TOGGLE_ID = "fast-collection-view-toggle";

/** What TIDAL's grid page looked like the last time it was shown, for the diagnostic report */
export const nativePageState = { lines: ["TIDAL's grid not shown yet"] };
/** Font of TIDAL's page title, so the plugin's title looks the same */
export const nativeTitleStyle: Partial<Record<"fontSize" | "fontWeight" | "fontFamily" | "letterSpacing" | "lineHeight", string>> = {};
const snapshotNative = () => {
	const main = document.querySelector<HTMLElement>("main#main, main");
	if (!main || kindOfPath(location.pathname) === undefined) return;
	const lines = [`${location.pathname}: main padding-top ${getComputedStyle(main).paddingTop}`];
	const heading = main.querySelector("h1");
	if (heading) {
		const style = getComputedStyle(heading);
		Object.assign(nativeTitleStyle, {
			fontSize: style.fontSize,
			fontWeight: style.fontWeight,
			fontFamily: style.fontFamily,
			letterSpacing: style.letterSpacing,
			lineHeight: style.lineHeight,
		});
		lines.push(`  title font: ${style.fontSize} ${style.fontWeight} ${style.fontFamily.slice(0, 40)}, line-height ${style.lineHeight}`);
	}
	for (const element of [...main.querySelectorAll("h1, h2, [data-test], button")].slice(0, 25)) {
		const box = element.getBoundingClientRect();
		const test = element.getAttribute("data-test");
		const text = element.childElementCount === 0 || /^H[12]$/.test(element.tagName) ? (element.textContent ?? "").trim().slice(0, 40) : "";
		lines.push(
			`  <${element.tagName.toLowerCase()}${test ? ` data-test="${test}"` : ""} class="${String(element.className).slice(0, 50)}">${text ? ` "${text}"` : ""} at ${Math.round(box.left)},${Math.round(box.top)} ${Math.round(box.width)}x${Math.round(box.height)}`,
		);
	}
	nativePageState.lines = lines;
};

/** The List / Grid switch on TIDAL's grid pages, next to their title like on the plugin's page */
const updateToggle = () => {
	const kind = kindOfPath(location.pathname);
	let toggle = document.getElementById(TOGGLE_ID);
	if (kind === undefined || listMode(kind)) return toggle?.remove();
	if (toggle?.getAttribute("data-kind") !== kind) {
		toggle?.remove();
		toggle = createViewToggle("grid", () => {
			setListMode(kind, true);
			document.getElementById(TOGGLE_ID)?.remove();
			openList(kind, true);
		});
		toggle.id = TOGGLE_ID;
		toggle.setAttribute("data-kind", kind);
		toggle.style.position = "fixed";
		toggle.style.zIndex = "20";
		document.body.append(toggle);
	}
	placeOnNative(toggle);
};

/** TIDAL's grid is moved to the list's places while it draws, then left alone (it may scroll) */
let alignUntil = 0;
const ALIGN_MS = 4_000;
const alignTick = () => {
	if (Date.now() > alignUntil) return;
	const kind = kindOfPath(location.pathname);
	if (kind === undefined || listMode(kind) || !storage.compactGrid) return;
	const title = nativeTitle();
	if (!title) return;
	alignNative(title);
	updateToggle();
};

export const startNavigation = (unloads: LunaUnloads) => {
	unloads.add(() => document.getElementById(TOGGLE_ID)?.remove());

	// Links to Collection > Albums / Artists (sidebar, Collection page): open the list before TIDAL starts drawing its grid
	const onClick = (event: MouseEvent) => {
		if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		const link = (event.target as Element | null)?.closest?.("a[href]");
		const kind = kindOfPath(link?.getAttribute("href"));
		if (kind === undefined || !listMode(kind)) return;
		event.preventDefault();
		event.stopPropagation();
		log(`link to ${kind} → list`);
		openList(kind);
	};
	document.addEventListener("click", onClick, true);
	unloads.add(() => document.removeEventListener("click", onClick, true));

	// Pages opened by TIDAL's code rather than a link
	redux.intercept("router/PUSH", unloads, (payload: any) => {
		const pathname = typeof payload === "string" ? payload : payload?.pathname;
		const kind = kindOfPath(pathname);
		if (kind === undefined || !listMode(kind)) return;
		log(`push ${pathname} → list`);
		safeTimeout(unloads, () => openList(kind, payload?.replace === true));
		return true;
	});

	// Anything else that ends on TIDAL's grid (back button, start up…): replace it with the list
	redux.intercept("router/NAVIGATED", unloads, ({ path, search }) => {
		log(`page ${path}${search ?? ""}`);
		const kind = kindOfPath(path);
		if (kind !== undefined && listMode(kind)) {
			log(`${kind} grid shown → list`);
			safeTimeout(unloads, () => openList(kind, true));
		}
		restoreNative();
		if (kind !== undefined) alignUntil = Date.now() + ALIGN_MS;
		safeTimeout(unloads, updateToggle, 50);
		safeTimeout(unloads, snapshotNative, 2_000);
	});

	// Follow TIDAL's title while its page scrolls or draws
	let frame = 0;
	const follow = () => {
		if (frame === 0 && document.getElementById(TOGGLE_ID))
			frame = requestAnimationFrame(() => {
				frame = 0;
				updateToggle();
			});
	};
	document.addEventListener("scroll", follow, { capture: true, passive: true });
	window.addEventListener("resize", follow);
	unloads.add(() => {
		document.removeEventListener("scroll", follow, { capture: true });
		window.removeEventListener("resize", follow);
	});
	safeInterval(
		unloads,
		() => {
			updateToggle();
			// TIDAL drew its grid again (filter, new data): adjust it again
			const kind = kindOfPath(location.pathname);
			const grid = document.querySelector("main [data-test='grid']");
			if (kind !== undefined && !listMode(kind) && storage.compactGrid && grid && !grid.hasAttribute("data-fast-collection-grid"))
				alignUntil = Math.max(alignUntil, Date.now() + 1_000);
		},
		500,
	);
	safeInterval(unloads, alignTick, 100);
	unloads.add(restoreNative);

	const kind = kindOfPath(location.pathname);
	if (kind !== undefined && listMode(kind)) openList(kind, true);
	if (kind !== undefined) alignUntil = Date.now() + ALIGN_MS;
	updateToggle();
};

/** Shows or hides the grid pages' button after a setting changed */
export const settingsChanged = () => {
	if (!storage.compactGrid) restoreNative();
	else alignUntil = Date.now() + ALIGN_MS;
	updateToggle();
};
