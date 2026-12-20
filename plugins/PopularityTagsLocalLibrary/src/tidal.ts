import { TidalApi } from "@luna/lib";

import { logLine } from "./status";
import { trace } from "./unloads";

const V2 = "https://openapi.tidal.com/v2";
/** Popularity, ISRC lookups and catalogues: worldwide. Search: France (search in WW only returns user uploads) */
export const WW = "WW";
export const SEARCH_CC = "FR";

export type JsonApiResource = { id: string; type: string; attributes?: Record<string, any>; relationships?: Record<string, any> };
export type JsonApiDoc = { data?: JsonApiResource | JsonApiResource[] | null; included?: JsonApiResource[]; links?: { next?: string } };

export class StopError extends Error {
	constructor() {
		super("Stopped");
	}
}

/** Answers kept for the length of one run (an album artist's compilation tracks can come back in several groups) */
const cache = {
	barcodes: new Map<string, TidalAlbum | null>(),
	discographies: new Map<string, Promise<{ albums: TidalAlbum[]; pages: number; complete: boolean }>>(),
	albumTracks: new Map<string, Promise<TidalTrack[]>>(),
};

export const api = {
	stopped: false,
	parallel: 3,
	requests: 0,
	failures: 0,
	rateLimited: 0,
	startedAt: 0,
	reset(parallel: number) {
		this.stopped = false;
		cache.barcodes.clear();
		cache.discographies.clear();
		cache.albumTracks.clear();
		this.parallel = Math.max(1, Math.min(6, Math.round(parallel) || 3));
		this.requests = 0;
		this.failures = 0;
		this.rateLimited = 0;
		this.startedAt = performance.now();
	},
	perSecond() {
		const s = (performance.now() - this.startedAt) / 1000;
		return s > 0 ? this.requests / s : 0;
	},
};

// Simple pool: at most `api.parallel` requests in flight. No timers between requests (timers are slowed down when TIDAL is in the background)
let inFlight = 0;
const waiting: (() => void)[] = [];
const acquire = async () => {
	if (inFlight < api.parallel) {
		inFlight++;
		return;
	}
	await new Promise<void>((resolve) => waiting.push(resolve));
	inFlight++;
};
const release = () => {
	inFlight--;
	waiting.shift()?.();
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET on the TIDAL API v2 (JSON:API). Returns null on 404. Retries on 429 (waits Retry-After), 5xx and network errors */
export const get = async (path: string): Promise<JsonApiDoc | null> => {
	if (api.stopped) throw new StopError();
	await acquire();
	try {
		for (let attempt = 1; ; attempt++) {
			if (api.stopped) throw new StopError();
			api.requests++;
			let res: Response;
			try {
				const headers = { ...(await TidalApi.getAuthHeaders()), accept: "application/vnd.api+json" };
				res = await fetch(V2 + path, { headers });
			} catch (err) {
				if (attempt >= 4) throw err;
				logLine(`Network error, retry ${attempt}/3: ${(err as Error).message}`);
				await sleep(1000 * 3 ** (attempt - 1));
				continue;
			}
			if (res.ok) {
				try {
					return (await res.json()) as JsonApiDoc;
				} catch (err) {
					if (attempt >= 4) throw new Error(`TIDAL sent an unreadable answer: ${(err as Error).message}`);
					await sleep(1000);
					continue;
				}
			}
			if (res.status === 404) return null;
			if ((res.status === 401 || res.status === 403) && attempt < 3) {
				// Login token renewed during a long run: get fresh headers and try again
				logLine(`TIDAL ${res.status}, retrying with a fresh login`);
				await sleep(2000);
				continue;
			}
			if (res.status === 429) {
				api.rateLimited++;
				const wait = Math.min(120, Number(res.headers.get("retry-after")) || 10);
				logLine(`TIDAL asks to slow down (429): waiting ${wait} s`);
				await sleep(wait * 1000);
				attempt = 0;
				continue;
			}
			if (res.status >= 500 && attempt < 4) {
				logLine(`TIDAL error ${res.status}, retry ${attempt}/3`);
				await sleep(1000 * 3 ** (attempt - 1));
				continue;
			}
			api.failures++;
			const text = await res.text().catch(() => "");
			trace.warn(`TIDAL ${res.status} on ${path}`, text.slice(0, 300));
			throw new Error(`TIDAL ${res.status}: ${text.slice(0, 200)}`);
		}
	} finally {
		release();
	}
};

/** Path of a "next" link, relative to V2 */
export const nextPath = (link?: string) => (link ? (link.startsWith("http") ? link.replace(V2, "") : link) : undefined);

export const includedOf = (doc: JsonApiDoc | null, type: string) => (doc?.included ?? []).filter((x) => x.type === type);
export const dataOf = (doc: JsonApiDoc | null) => (Array.isArray(doc?.data) ? doc.data : doc?.data ? [doc.data] : []);

/** Track as the plugin uses it */
export type TidalTrack = {
	id: string;
	title: string;
	version: string | null;
	isrc: string | null;
	/** 0 to 100 */
	pop: number | null;
	key?: string;
	bpm?: number;
	explicit: boolean;
	ai: boolean;
	/** TIDAL tone tags (moods), often empty */
	mood: string[];
	artistIds: string[];
	/** Albums of this recording (only when the request included albums) */
	albumIds: string[];
};

const idsOf = (rel: any): string[] =>
	(Array.isArray(rel?.data) ? rel.data : rel?.data ? [rel.data] : []).map((x: { id: string }) => String(x.id));

/** "ENERGETIC" or "energetic" → "Energetic"; other spellings are kept */
const moodWord = (s: string) => {
	const t = s.trim().replace(/[;|\r\n]+/g, " ");
	return /^[A-Z0-9_]+$/.test(t) || /^[a-z0-9_]+$/.test(t)
		? t
				.toLowerCase()
				.split("_")
				.filter((w) => w)
				.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
				.join(" ")
		: t;
};

export const toTrack = (r: JsonApiResource): TidalTrack => {
	const a = r.attributes ?? {};
	return {
		id: String(r.id),
		title: a.title ?? "",
		version: a.version ?? null,
		isrc: a.isrc ?? null,
		pop: typeof a.popularity === "number" ? Math.round(a.popularity * 100) : null,
		key: a.key && a.key !== "UNKNOWN" ? `${a.key}|${a.keyScale ?? ""}` : undefined,
		bpm: typeof a.bpm === "number" && a.bpm > 0 ? Math.round(a.bpm) : undefined,
		explicit: a.explicit === true,
		ai: a.ai === true,
		mood: Array.isArray(a.toneTags)
			? [...new Set(a.toneTags.filter((x: unknown): x is string => typeof x === "string" && x.trim() !== "").map(moodWord))].slice(0, 10)
			: [],
		artistIds: idsOf(r.relationships?.artists),
		albumIds: idsOf(r.relationships?.albums),
	};
};

export type TidalArtist = { id: string; name: string; pop: number | null; followers: number | null };
export const toArtist = (r: JsonApiResource): TidalArtist => ({
	id: String(r.id),
	name: r.attributes?.name ?? "",
	pop: typeof r.attributes?.popularity === "number" ? Math.round(r.attributes.popularity * 100) : null,
	followers: typeof r.attributes?.numberOfFollowers === "number" ? r.attributes.numberOfFollowers : null,
});

const chunks = <T>(list: T[], size: number) =>
	Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

export type TrackBatch = { tracks: TidalTrack[]; artists: Map<string, TidalArtist>; albums: Map<string, TidalAlbum> };

/** Tracks from a /tracks filter, 20 per request. include "artists,albums" brings each track's artists and albums in the same request */
const trackBatch = async (filter: "isrc" | "id", values: string[], include: string): Promise<TrackBatch> => {
	const out: TrackBatch = { tracks: [], artists: new Map(), albums: new Map() };
	await Promise.all(
		chunks(values, 20).map(async (chunk) => {
			const doc = await get(
				`/tracks?countryCode=${WW}&filter[${filter}]=${chunk.map(encodeURIComponent).join(",")}${include ? `&include=${include}` : ""}`,
			);
			for (const t of dataOf(doc)) if (t.type === "tracks") out.tracks.push(toTrack(t));
			for (const a of includedOf(doc, "artists")) out.artists.set(String(a.id), toArtist(a));
			for (const a of includedOf(doc, "albums")) out.albums.set(String(a.id), toAlbum(a));
		}),
	);
	return out;
};

/** Tracks by ISRC (WW), with their artists and albums. Several ISRCs in one request: TIDAL returns the most popular version of each */
export const tracksByIsrc = (isrcs: string[]) => trackBatch("isrc", isrcs, "artists,albums");

/** Tracks by id (WW). With include "": the track only (quick run) */
export const tracksById = (ids: string[], include = "artists,albums") =>
	trackBatch(
		"id",
		ids.filter((id) => /^\d+$/.test(id)),
		include,
	);

/** Artists by id (popularity and followers are the same in every country) */
export const artistsById = async (ids: string[]) => {
	const artists = new Map<string, TidalArtist>();
	await Promise.all(
		chunks(ids, 20).map(async (chunk) => {
			const doc = await get(`/artists?countryCode=${WW}&filter[id]=${chunk.join(",")}`);
			for (const a of dataOf(doc)) artists.set(String(a.id), toArtist(a));
		}),
	);
	return artists;
};

/** Artists found by a name search (FR). The order of the results is lost, so callers compare names */
export const searchArtists = async (name: string) => {
	const doc = await get(
		`/searchResults?countryCode=${SEARCH_CC}&explicitFilter=INCLUDE&filter[query]=${encodeURIComponent(name)}&include=artists`,
	);
	return includedOf(doc, "artists").map(toArtist);
};

/** Track ids found by a text search (FR) */
export const searchTrackIds = async (query: string) => {
	const doc = await get(
		`/searchResults?countryCode=${SEARCH_CC}&explicitFilter=INCLUDE&filter[query]=${encodeURIComponent(query)}&include=tracks`,
	);
	return includedOf(doc, "tracks").map((t) => ({ id: String(t.id), title: t.attributes?.title ?? "", version: t.attributes?.version ?? null }));
};

/** Album as the plugin uses it */
export type TidalAlbum = {
	id: string;
	title: string;
	version: string | null;
	type: string | null;
	pop: number | null;
	barcode: string | null;
	artistIds: string[];
};
export const toAlbum = (r: JsonApiResource): TidalAlbum => {
	const a = r.attributes ?? {};
	return {
		id: String(r.id),
		title: a.title ?? "",
		version: a.version ?? null,
		type: a.albumType ?? a.type ?? null,
		pop: typeof a.popularity === "number" ? Math.round(a.popularity * 100) : null,
		barcode: a.barcodeId != null ? String(a.barcodeId) : null,
		artistIds: idsOf(r.relationships?.artists),
	};
};

/** Barcode without its leading zeros: TIDAL stores "00602577549045" (14 digits) for the UPC 602577549045 */
export const barcodeKey = (code: string) => code.replace(/\D/g, "").replace(/^0+/, "");
/** Forms sent to TIDAL: the barcode as written, and as 12, 13 and 14 digits */
const barcodeVariants = (code: string) => {
	const key = barcodeKey(code);
	const v = new Set([code]);
	for (const n of [12, 13, 14]) if (key.length <= n) v.add(key.padStart(n, "0"));
	return [...v];
};

/** Albums by barcode (UPC/EAN), WW, 20 per request. Returns barcode as given → album. Kept for the run */
export const albumsByBarcode = async (codes: string[]) => {
	const byCode = new Map<string, TidalAlbum>();
	const todo = [...new Set(codes)].filter((c) => barcodeKey(c).length >= 8 && !cache.barcodes.has(barcodeKey(c)));
	const found = new Map<string, TidalAlbum>();
	await Promise.all(
		chunks([...new Set(todo.flatMap(barcodeVariants))], 20).map(async (chunk) => {
			const doc = await get(`/albums?countryCode=${WW}&filter[barcodeId]=${chunk.join(",")}`);
			for (const a of dataOf(doc).map(toAlbum)) {
				const key = a.barcode ? barcodeKey(a.barcode) : "";
				const cur = found.get(key);
				if (key && (!cur || (a.pop ?? -1) > (cur.pop ?? -1))) found.set(key, a);
			}
		}),
	);
	for (const c of todo) cache.barcodes.set(barcodeKey(c), found.get(barcodeKey(c)) ?? null);
	for (const c of codes) {
		const a = cache.barcodes.get(barcodeKey(c));
		if (a) byCode.set(c, a);
	}
	return byCode;
};

/** Albums by id (WW), 20 per request (quick run, search results) */
export const albumsById = async (ids: string[]) => {
	const albums = new Map<string, TidalAlbum>();
	await Promise.all(
		chunks(
			[...new Set(ids)].filter((id) => /^\d+$/.test(id)),
			20,
		).map(async (chunk) => {
			const doc = await get(`/albums?countryCode=${WW}&filter[id]=${chunk.join(",")}`);
			for (const a of dataOf(doc)) if (a.type === "albums") albums.set(String(a.id), toAlbum(a));
		}),
	);
	return albums;
};

/** Albums found by a title search (FR), with their artists. Popularity must then be read in WW (albumsById) */
export const searchAlbums = async (query: string) => {
	const doc = await get(
		`/searchResults?countryCode=${SEARCH_CC}&explicitFilter=INCLUDE&filter[query]=${encodeURIComponent(query)}&include=albums,albums.artists`,
	);
	const artists = new Map(includedOf(doc, "artists").map((a) => [String(a.id), toArtist(a)] as const));
	return { albums: includedOf(doc, "albums").map(toAlbum), artists };
};

/** An artist's albums, EPs and singles (WW). Kept for the run */
export const artistAlbums = (artistId: string, maxPages = 60) => {
	let p = cache.discographies.get(artistId);
	if (!p) {
		p = (async () => {
			const albums: TidalAlbum[] = [];
			let path: string | undefined = `/artists/${artistId}/relationships/albums?countryCode=${WW}&include=albums`;
			let pages = 0;
			while (path && pages < maxPages) {
				const doc = await get(path);
				pages++;
				for (const a of includedOf(doc, "albums")) albums.push(toAlbum(a));
				path = nextPath(doc?.links?.next);
			}
			return { albums, pages, complete: !path };
		})();
		// A failed request must not stay in the cache
		p.catch(() => cache.discographies.delete(artistId));
		cache.discographies.set(artistId, p);
	}
	return p;
};

/** An artist's whole catalogue (WW), one copy per recording (collapseBy=FINGERPRINT keeps the most popular copy) */
export const catalogue = async (artistId: string, maxPages = 150) => {
	const tracks: TidalTrack[] = [];
	let path: string | undefined = `/artists/${artistId}/relationships/tracks?countryCode=${WW}&collapseBy=FINGERPRINT&include=tracks`;
	let pages = 0;
	while (path && pages < maxPages) {
		const doc = await get(path);
		pages++;
		for (const t of includedOf(doc, "tracks")) tracks.push(toTrack(t));
		path = nextPath(doc?.links?.next);
	}
	return { tracks, pages, complete: !path };
};

/** The tracks of one album (WW). Kept for the run */
export const albumTracks = (albumId: string, maxPages = 10) => {
	let p = cache.albumTracks.get(albumId);
	if (!p) {
		p = (async () => {
			const tracks: TidalTrack[] = [];
			let path: string | undefined = `/albums/${albumId}/relationships/items?countryCode=${WW}&include=items`;
			let pages = 0;
			while (path && pages < maxPages) {
				const doc = await get(path);
				pages++;
				for (const t of includedOf(doc, "tracks")) tracks.push(toTrack(t));
				path = nextPath(doc?.links?.next);
			}
			return tracks;
		})();
		p.catch(() => cache.albumTracks.delete(albumId));
		cache.albumTracks.set(albumId, p);
	}
	return p;
};
