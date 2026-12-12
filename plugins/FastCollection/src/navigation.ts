import { type LunaUnloads } from "@luna/core";
import { redux, safeTimeout } from "@luna/lib";

import { listMode, setListMode, type Kind } from "./storage";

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

const TOGGLE_ID = "fast-collection-list-toggle";

/** A "List view" button on TIDAL's grid pages, to switch back */
const updateToggle = () => {
	const kind = kindOfPath(location.pathname);
	let button = document.getElementById(TOGGLE_ID) as HTMLButtonElement | null;
	if (kind === undefined || listMode(kind)) return button?.remove();
	if (button === null) {
		button = document.createElement("button");
		button.id = TOGGLE_ID;
		button.className = "fc-list-toggle";
		button.innerHTML = `<span aria-hidden="true">☰</span> List view`;
		button.title = "Show this page as Fast Collection's list";
		document.body.append(button);
	}
	button.onclick = () => {
		setListMode(kind, true);
		button?.remove();
		openList(kind, true);
	};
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
		safeTimeout(unloads, updateToggle, 50);
	});

	const kind = kindOfPath(location.pathname);
	if (kind !== undefined && listMode(kind)) openList(kind, true);
	updateToggle();
};

/** Shows or hides the grid pages' button after a setting changed */
export const settingsChanged = () => updateToggle();
