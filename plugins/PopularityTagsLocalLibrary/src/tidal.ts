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

export const api = {
	stopped: false,
	parallel: 3,
	requests: 0,
	failures: 0,
	rateLimited: 0,
	startedAt: 0,
	reset(parallel: number) {
		this.stopped = false;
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
	artistIds: string[];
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
		artistIds: (r.relationships?.artists?.data ?? []).map((x: { id: string }) => String(x.id)),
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

/** Tracks by ISRC (WW), 20 per request, with their artists. Several ISRCs in one request: TIDAL returns the most popular version of each */
export const tracksByIsrc = async (isrcs: string[]) => {
	const tracks: TidalTrack[] = [];
	const artists = new Map<string, TidalArtist>();
	await Promise.all(
		chunks(isrcs, 20).map(async (chunk) => {
			const doc = await get(`/tracks?countryCode=${WW}&filter[isrc]=${chunk.map(encodeURIComponent).join(",")}&include=artists`);
			for (const t of dataOf(doc)) tracks.push(toTrack(t));
			for (const a of includedOf(doc, "artists")) artists.set(String(a.id), toArtist(a));
		}),
	);
	return { tracks, artists };
};

/** Tracks by id (WW), 20 per request, with their artists */
export const tracksById = async (ids: string[]) => {
	const tracks: TidalTrack[] = [];
	const artists = new Map<string, TidalArtist>();
	await Promise.all(
		chunks(ids, 20).map(async (chunk) => {
			const doc = await get(`/tracks?countryCode=${WW}&filter[id]=${chunk.join(",")}&include=artists`);
			for (const t of dataOf(doc)) tracks.push(toTrack(t));
			for (const a of includedOf(doc, "artists")) artists.set(String(a.id), toArtist(a));
		}),
	);
	return { tracks, artists };
};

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
export type TidalAlbum = { id: string; title: string; version: string | null; type: string | null; pop: number | null; barcode: string | null };
export const toAlbum = (r: JsonApiResource): TidalAlbum => {
	const a = r.attributes ?? {};
	return {
		id: String(r.id),
		title: a.title ?? "",
		version: a.version ?? null,
		type: a.albumType ?? a.type ?? null,
		pop: typeof a.popularity === "number" ? Math.round(a.popularity * 100) : null,
		barcode: a.barcodeId ?? null,
	};
};

/** Barcode variants: TIDAL may store a 12-digit UPC as 13 digits with a leading 0, or the other way round */
const barcodeVariants = (code: string) => {
	const v = new Set([code]);
	if (code.length === 13 && code.startsWith("0")) v.add(code.slice(1));
	if (code.length === 12) v.add("0" + code);
	return [...v];
};

/** Albums by barcode (UPC/EAN), WW, 20 per request. Returns barcode as given → album */
export const albumsByBarcode = async (codes: string[]) => {
	const byCode = new Map<string, TidalAlbum>();
	const variantOf = new Map<string, string>();
	for (const c of codes) for (const v of barcodeVariants(c)) variantOf.set(v, c);
	await Promise.all(
		chunks([...variantOf.keys()], 20).map(async (chunk) => {
			const doc = await get(`/albums?countryCode=${WW}&filter[barcodeId]=${chunk.join(",")}`);
			for (const a of dataOf(doc).map(toAlbum)) {
				const original = a.barcode ? variantOf.get(a.barcode) : undefined;
				if (original && !byCode.has(original)) byCode.set(original, a);
			}
		}),
	);
	return byCode;
};

/** An artist's albums, EPs and singles (WW) */
export const artistAlbums = async (artistId: string, maxPages = 60) => {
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
