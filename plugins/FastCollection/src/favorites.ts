import { ReactiveStore, type LunaUnloads } from "@luna/core";
import { TidalApi, redux } from "@luna/lib";

import type { Kind } from "./storage";

export type Ref = { id: number; name: string };

export type Album = {
	id: number;
	title: string;
	version?: string;
	cover?: string;
	artists: Ref[];
	/** "2019-05-10" */
	released?: string;
	tracks?: number;
	/** Seconds */
	duration?: number;
	explicit?: boolean;
	/** ALBUM, EP or SINGLE */
	type?: string;
	popularity?: number;
	/** Tags like HIRES_LOSSLESS, DOLBY_ATMOS */
	tags?: string[];
	/** Record label, from the album's copyright line */
	label?: string;
	/** When it was added to the favorites (ms) */
	added: number;
};

export type Artist = {
	id: number;
	name: string;
	picture?: string;
	popularity?: number;
	/** What TIDAL credits them as: Artist, Songwriter, Producer… */
	roles?: string[];
	added: number;
};

type Loaded<T> = {
	items: T[];
	/** Total TIDAL reported, to show progress while loading */
	total?: number;
	loading: boolean;
	/** When the list was last loaded in full (ms) */
	at?: number;
	error?: string;
};

/** Pages of a favorites list: TIDAL answers up to a few thousand items a page, smaller sizes are tried when one is refused */
const PAGE_SIZES = [1000, 500, 100, 50];
const PARALLEL = 3;
/** A list loaded more than this long ago is loaded again in the background when its page is opened */
const STALE_MS = 15 * 60_000;

// What the plugin did, for the diagnostic report
export const loadLog: string[] = [];
const log = (line: string) => {
	loadLog.push(`${new Date().toLocaleTimeString()} ${line}`);
	if (loadLog.length > 40) loadLog.shift();
};

const cache = ReactiveStore.getStore("@damocles-fr/fast-collection");

const userId = () => {
	const state = redux.store.getState() as any;
	return state.session?.userId ?? state.user?.meta?.id;
};

/** Ids of the favorites TIDAL keeps in its store, to notice an album added or removed elsewhere */
export const tidalFavoriteCount = (kind: Kind): number | undefined => {
	const favorites = (redux.store.getState() as any).favorites;
	const ids = favorites?.[kind];
	return Array.isArray(ids) ? ids.length : undefined;
};

class FavoritesError extends Error {
	constructor(
		public readonly status: number,
		message: string,
	) {
		super(message);
	}
}

const fetchPage = async (kind: Kind, limit: number, offset: number) => {
	const url = `https://desktop.tidal.com/v1/users/${userId()}/favorites/${kind}?${TidalApi.queryArgs()}&limit=${limit}&offset=${offset}&order=DATE&orderDirection=DESC`;
	const response = await fetch(url, { headers: await TidalApi.getAuthHeaders() });
	if (!response.ok) throw new FavoritesError(response.status, `${response.status} ${response.statusText}`.trim());
	return (await response.json()) as { totalNumberOfItems?: number; items?: { created?: string; item?: any }[] };
};

const refs = (list: any): Ref[] =>
	(Array.isArray(list) ? list : [])
		.filter((artist) => artist && artist.name)
		.map((artist) => ({ id: Number(artist.id), name: String(artist.name) }));

const addedAt = (created: unknown) => {
	const at = typeof created === "string" ? Date.parse(created) : NaN;
	return Number.isFinite(at) ? at : 0;
};

/** "℗ 2019 Republic Records, a division of UMG Recordings, Inc." reads "Republic Records" */
export const labelOf = (copyright: unknown) => {
	if (typeof copyright !== "string") return undefined;
	let text = copyright.replace(/\s+/g, " ").trim();
	const licensed = text.match(/under (?:exclusive )?licen[cs]e to (.+)$/i);
	if (licensed) text = licensed[1];
	for (let step = 0; step < 4; step++) text = text.replace(/^(?:[℗©]|\((?:p|c)\)|(?:p|c)(?=\s*\d)|\d{4}(?:\s*[-–,]\s*\d{4})?|[,.;:/-])\s*/i, "");
	text = text
		.split(/,\s|\s\/\s|;\s|\.\s| under | distributed by | marketed by | for the /i)[0]
		.replace(/[.,;]+$/, "")
		.trim();
	return text.length >= 2 && text.length <= 60 ? text : undefined;
};

const toAlbum = ({ created, item }: { created?: string; item?: any }): Album | undefined => {
	if (!item || item.id === undefined) return undefined;
	return {
		id: Number(item.id),
		title: String(item.title ?? ""),
		version: item.version || undefined,
		cover: item.cover || undefined,
		artists: refs(item.artists?.length ? item.artists : [item.artist]),
		released: item.releaseDate || item.streamStartDate?.slice(0, 10) || undefined,
		tracks: item.numberOfTracks,
		duration: item.duration,
		explicit: item.explicit || undefined,
		type: item.type || undefined,
		popularity: item.popularity,
		tags: Array.isArray(item.mediaMetadata?.tags) ? item.mediaMetadata.tags.map(String) : undefined,
		label: labelOf(item.copyright),
		added: addedAt(created),
	};
};

const toArtist = ({ created, item }: { created?: string; item?: any }): Artist | undefined => {
	if (!item || item.id === undefined) return undefined;
	return {
		id: Number(item.id),
		name: String(item.name ?? ""),
		picture: item.picture || undefined,
		popularity: item.popularity,
		roles: Array.isArray(item.artistRoles)
			? [...new Set<string>(item.artistRoles.map((role: any) => String(role?.category ?? "")).filter(Boolean))]
			: undefined,
		added: addedAt(created),
	};
};

type Store<T> = {
	state: Loaded<T>;
	listeners: Set<() => void>;
	running?: Promise<void>;
	stale: boolean;
	/** TIDAL's count of favorites when the list was last loaded: TIDAL can count some the API doesn't send (unavailable ones) */
	countAtLoad?: number;
};

const stores: { albums: Store<Album>; artists: Store<Artist> } = {
	albums: { state: { items: [], loading: false }, listeners: new Set(), stale: true },
	artists: { state: { items: [], loading: false }, listeners: new Set(), stale: true },
};

const setState = <T>(store: Store<T>, state: Partial<Loaded<T>>) => {
	store.state = { ...store.state, ...state };
	for (const listener of store.listeners) listener();
};

export const subscribe = (kind: Kind) => (listener: () => void) => {
	const { listeners } = stores[kind];
	listeners.add(listener);
	return () => listeners.delete(listener);
};
export const snapshot = <K extends Kind>(kind: K) => stores[kind].state as K extends "albums" ? Loaded<Album> : Loaded<Artist>;

/** The list saved last time, shown at once while the fresh one loads */
const restore = async (kind: Kind) => {
	const store = stores[kind];
	if (store.state.at !== undefined || store.state.items.length > 0) return;
	try {
		const saved = await cache.get<{ at: number; items: any[] }>(kind);
		if (saved && Array.isArray(saved.items) && store.state.items.length === 0) {
			setState(store, { items: saved.items, at: saved.at, total: saved.items.length });
			log(`${kind}: ${saved.items.length} restored from the last session`);
		}
	} catch (err) {
		log(`${kind}: saved list unreadable (${(err as Error).message})`);
	}
};

let pageSize = PAGE_SIZES[0];

/** Every favorite, newest first, a few pages at a time */
const loadAll = async (kind: Kind) => {
	const store = stores[kind] as Store<Album | Artist>;
	const convert: (entry: any) => Album | Artist | undefined = kind === "albums" ? toAlbum : toArtist;
	const started = performance.now();
	setState(store, { loading: true, error: undefined });

	// First page: the total, and the page size TIDAL accepts
	let first: Awaited<ReturnType<typeof fetchPage>> | undefined;
	for (const size of PAGE_SIZES.filter((size) => size <= pageSize)) {
		try {
			first = await fetchPage(kind, size, 0);
			pageSize = size;
			break;
		} catch (err) {
			if (!(err instanceof FavoritesError) || err.status !== 400) throw err;
			log(`${kind}: page of ${size} refused, trying smaller`);
		}
	}
	if (first === undefined) throw new Error("TIDAL refused every page size");

	const total = first.totalNumberOfItems ?? first.items?.length ?? 0;
	const pages: (any[] | undefined)[] = [first.items ?? []];
	const offsets: number[] = [];
	for (let offset = pageSize; offset < total; offset += pageSize) offsets.push(offset);

	const items = () =>
		pages
			.flatMap((page) => page ?? [])
			.map(convert)
			.filter((item): item is Album | Artist => item !== undefined);
	// Show the first page at once when nothing was saved
	if (store.state.items.length === 0) setState(store, { items: items(), total });

	let next = 0;
	const worker = async () => {
		while (next < offsets.length) {
			const index = next++;
			const page = await fetchPage(kind, pageSize, offsets[index]);
			pages[index + 1] = page.items ?? [];
		}
	};
	await Promise.all(Array.from({ length: Math.min(PARALLEL, offsets.length) }, worker));

	const all = items();
	const received = pages.reduce((sum, page) => sum + (page?.length ?? 0), 0);
	// The same item twice when a favorite was added while loading
	const unique = [...new Map(all.map((item) => [item.id, item])).values()];
	const at = Date.now();
	setState(store, { items: unique, total: unique.length, at, loading: false });
	store.stale = false;
	store.countAtLoad = tidalFavoriteCount(kind);
	log(
		`${kind}: ${unique.length} loaded in ${Math.round(performance.now() - started)} ms (${offsets.length + 1} pages of ${pageSize}, TIDAL said ${total}, sent ${received}, TIDAL's store counts ${store.countAtLoad ?? "?"})`,
	);
	cache.set(kind, { at, items: unique }).catch((err: Error) => log(`${kind}: couldn't save the list (${err.message})`));
};

/** Loads the list when it's missing, old, or TIDAL's count of favorites changed */
export const ensure = async (kind: Kind, force = false) => {
	const store = stores[kind] as Store<Album | Artist>;
	if (store.running) return store.running;
	await restore(kind);
	const { at, items } = store.state;
	const count = tidalFavoriteCount(kind);
	// A favorite added or removed elsewhere changes TIDAL's count (it may differ from the list's for good: unavailable items)
	const countChanged = count !== undefined && count > 0 && count !== (store.countAtLoad ?? items.length);
	// The list saved last session is shown meanwhile, and replaced once loaded
	if (!force && !store.stale && at !== undefined && Date.now() - at < STALE_MS && !countChanged) return;
	store.running = loadAll(kind)
		.catch((err: Error) => {
			log(`${kind}: loading failed (${err.message})`);
			setState(store, { loading: false, error: err.message });
		})
		.finally(() => (store.running = undefined));
	return store.running;
};

/** A favorite added or removed anywhere in TIDAL makes the list load again next time it's shown */
export const watchFavorites = (unloads: LunaUnloads) => {
	redux.intercept(
		["content/ADD_ITEMS_TO_FAVORITES_SUCCESS", "content/REMOVE_ITEMS_FROM_FAVORITES_SUCCESS", "favorites/SET_FAVORITE_IDS"],
		unloads,
		() => {
			stores.albums.stale = true;
			stores.artists.stale = true;
		},
	);
};
