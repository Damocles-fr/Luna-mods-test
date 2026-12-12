import { Album } from "@luna/lib";

import { BECAUSE_SECTION, setDiscovered, storage, type PageLink } from "./storage";

/** The album a "Because you listened to" row of Home is about */
export type BecauseAlbum = { id?: string | number; title?: string; cover?: string; artist?: string; src: string };

const MAX_ELEMENT_DEPTH = 10;
const MAX_COMPONENT_DEPTH = 40;
const MAX_SEARCH_DEPTH = 4;
const MAX_TEXT = 80;

const isId = (value: unknown): value is string | number => typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value));

const getReactFiber = (element: Element): any => {
	const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$") || name.startsWith("__reactInternalInstance$"));
	return key === undefined ? undefined : (element as any)[key];
};

/** An album, as TIDAL's store ({ id, title, cover }) or its pages ({ type: "ALBUM", data }) have it */
const asAlbum = (value: any): Omit<BecauseAlbum, "src"> | undefined => {
	if (value === null || typeof value !== "object") return undefined;
	const typed = String(value.type ?? value.itemType ?? "").toLowerCase();
	const inner = value.data ?? value.item;
	if ((typed === "album" || typed === "albums") && inner && typeof inner === "object" && isId(inner.id)) return asAlbum({ ...inner, type: "ALBUM" });
	if (!isId(value.id) || "trackNumber" in value) return undefined;
	if (typed !== "album" && !("numberOfTracks" in value) && !("albumType" in value) && !(typeof value.cover === "string" && typeof value.title === "string"))
		return undefined;
	const artist = value.artist?.name ?? value.artists?.[0]?.name;
	return {
		id: value.id,
		title: typeof value.title === "string" ? value.title : undefined,
		cover: typeof value.cover === "string" ? value.cover : undefined,
		artist: typeof artist === "string" ? artist : undefined,
	};
};

/** The row's album in what the row was drawn from: the module's header ({ header: album }), as in TIDAL's v2 home feed */
const albumInProps = (props: any) => {
	const seen = new Set<unknown>();
	const search = (value: any, depth: number): Omit<BecauseAlbum, "src"> | undefined => {
		if (value === null || typeof value !== "object" || seen.has(value) || depth > MAX_SEARCH_DEPTH) return undefined;
		// React elements and DOM nodes lead everywhere
		if (value.$$typeof !== undefined || value instanceof Node) return undefined;
		seen.add(value);
		for (const key of ["header", "headerItem", "contextItem", "context"]) {
			const album = asAlbum(value[key]);
			if (album) return album;
		}
		if (Array.isArray(value)) return undefined;
		for (const key of Object.keys(value)) {
			if (key === "children" || key.startsWith("_")) continue;
			const album = search(value[key], depth + 1);
			if (album) return album;
		}
		return undefined;
	};
	return search(props, 0);
};

const albumIdFromHref = (href: string | null) => (href && !href.includes("/track/") ? href.match(/\/album\/(?:[^/?#]+\/)?(\d+)/)?.[1] : undefined);

/** The smallest block holding the link and no other section's "View all" */
const sectionOf = (link: Element) => {
	let section: Element = link;
	for (let element = link.parentElement, depth = 0; element && depth < MAX_ELEMENT_DEPTH; element = element.parentElement, depth++) {
		if (element.querySelectorAll(`a[href*="/view-all"]`).length > 1) break;
		section = element;
	}
	return section;
};

const leafTexts = (root: Element) =>
	[...root.querySelectorAll("*")]
		.filter((element) => element.childElementCount === 0 && element.tagName.toLowerCase() !== "svg")
		.map((element) => ({ element, text: (element.textContent ?? "").trim() }))
		.filter(({ text }) => text !== "");

/** What the plugin saw of the last "Because you listened to" rows, for the diagnostic report */
export const becauseDebug: string[] = [];
const debug = (line: string) => {
	becauseDebug.push(line);
	if (becauseDebug.length > 12) becauseDebug.shift();
};

/**
 * The album of a "Because you listened to" row, from its "View all" link: in the data the row was drawn from,
 * else from the row's album link, else from its text ("Because you listened to" then the album's title).
 */
export const findBecauseAlbum = (link: Element): BecauseAlbum | undefined => {
	const section = sectionOf(link);

	// 1. The data the row was drawn from
	for (let element: Element | null = link, depth = 0; element && depth < MAX_ELEMENT_DEPTH && section.contains(element); element = element.parentElement, depth++) {
		let fiber = getReactFiber(element);
		for (let level = 0; fiber && level < MAX_COMPONENT_DEPTH; level++, fiber = fiber.return) {
			const props = fiber.memoizedProps;
			if (props && typeof props === "object") {
				const album = albumInProps(props);
				if (album?.title) return { ...album, src: "props" };
			}
		}
	}

	// 2. The row's text: the title right after "Because you listened to"
	const texts = leafTexts(section);
	debug(`${link.getAttribute("href")}: ${texts.slice(0, 8).map(({ text }) => JSON.stringify(text.slice(0, 40))).join(", ")}`);
	const index = texts.findIndex(({ text }) => /because you listened to/i.test(text));
	if (index === -1) return undefined;
	const rest = texts[index].text.replace(/^.*because you listened to\s*:?\s*/i, "").trim();
	const next = texts
		.slice(index + 1)
		.find(({ element, text }) => text.length <= MAX_TEXT && !/^(view|show|see) all$/i.test(text) && !link.contains(element));
	const title = rest !== "" ? rest : next?.text;
	const titleElement = rest !== "" ? texts[index].element : next?.element;
	const albumLink = titleElement?.closest("a") ?? section.querySelector(`a[href*="/album/"]`);
	return { id: albumIdFromHref(albumLink?.getAttribute("href") ?? null), title, src: "text" };
};

const known = new Map<string, Promise<Album | undefined>>();
/** Fills in what the row didn't show (cover, artist) from TIDAL's album data */
export const completeAlbum = async (page: PageLink) => {
	if (page.albumId === undefined || (page.cover && page.artist && page.label)) return;
	const key = String(page.albumId);
	if (!known.has(key)) known.set(key, Album.fromId(page.albumId).catch(() => undefined));
	const album = (await known.get(key))?.tidalAlbum as any;
	if (!album) return;
	const update = {
		label: page.label || album.title,
		cover: page.cover ?? album.cover,
		artist: page.artist ?? album.artist?.name ?? album.artists?.[0]?.name,
	};
	setDiscovered(storage.discovered.map((other) => (other.path === page.path ? { ...other, ...update } : other)));
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The element scrolling TIDAL's page: the first scrollable block around its sections */
const pageScroller = () => {
	const start = document.querySelector(`main a[href*="/view-all"], #main a[href*="/view-all"]`) ?? document.querySelector("main, #main");
	for (let element = start?.parentElement; element; element = element.parentElement) {
		const { overflowY } = getComputedStyle(element);
		if ((overflowY === "auto" || overflowY === "scroll") && element.scrollHeight > element.clientHeight + 4) return element;
	}
	return document.scrollingElement as HTMLElement | null;
};

const listeners = new Set<(path: string) => void>();
/** Called for each "Because you listened to" row seen, during a scan */
export const becauseSeen = (path: string) => {
	if (!BECAUSE_SECTION.test(path)) return;
	for (const listener of listeners) listener(path);
};

export type ScanState = { running: boolean; message: string };
export const scan: ScanState = { running: false, message: "" };

/**
 * Opens Home and scrolls it to the bottom, so that every "Because you listened to" row is drawn (TIDAL only draws
 * rows near the screen). The list then is the rows Home has now, in its order. `back` reopens the plugin's page.
 */
export const scanHome = async (open: (path: string) => void, back: () => void, read: (link: Element) => void) => {
	if (scan.running) return;
	scan.running = true;
	scan.message = "Reading Home…";
	const seen: string[] = [];
	const onSeen = (path: string) => !seen.includes(path) && seen.push(path);
	listeners.add(onSeen);
	// Rows already drawn when Home opens aren't "added": read them from the page
	const readShown = () => {
		for (const link of document.querySelectorAll(`a[href*="/view-all"]`)) {
			const path = link.getAttribute("href") ?? "";
			if (BECAUSE_SECTION.test(path) && !seen.includes(path) && !link.closest(`aside, [data-test="main-layout-sidebar-wrapper"], .sp-page`)) read(link);
		}
	};
	try {
		open("/");
		// Home's first rows
		for (let wait = 0; wait < 40 && !(location.pathname === "/" && document.querySelector(`main a[href*="/view-all"], #main a[href*="/view-all"]`)); wait++)
			await sleep(250);
		let lastHeight = -1;
		let still = 0;
		for (let step = 0; step < 80 && still < 3; step++) {
			if (location.pathname !== "/") throw new Error("left Home");
			const scroller = pageScroller();
			if (!scroller) break;
			readShown();
			scroller.scrollTop += Math.max(200, scroller.clientHeight * 0.8);
			await sleep(400);
			const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
			still = atBottom && scroller.scrollHeight === lastHeight ? still + 1 : 0;
			lastHeight = scroller.scrollHeight;
		}
		// Rows are read a moment after they're drawn
		await sleep(900);
		readShown();
		pageScroller()?.scrollTo({ top: 0 });
		if (seen.length > 0) {
			// Home's order, newest first: rows no longer on Home go
			const now = Date.now();
			const pages: PageLink[] = [];
			seen.forEach((path, index) => {
				const page = storage.discovered.find((other) => other.path === path);
				if (page) pages.push({ ...page, at: now - index });
			});
			setDiscovered(pages);
			scan.message = `${pages.length} found on Home`;
		} else scan.message = "No “Because you listened to” row on Home right now";
		back();
	} catch {
		scan.message = "Stopped: Home was left";
	} finally {
		listeners.delete(onSeen);
		scan.running = false;
	}
};

