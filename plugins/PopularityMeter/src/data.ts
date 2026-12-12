import { redux, TidalApi } from "@luna/lib";

import { logEvent, trace, unloads } from "./unloads";

// TIDAL's own data (redux store, v1 API) scores popularity from 0 to 100. The public v2 API, only used when an item
// is missing from the store, scores it from 0 to 1.
const V2 = "https://openapi.tidal.com/v2/";
const BATCH = 20;
const GAP_MS = 300;

type Kind = "track" | "album";

const content = () => redux.store.getState().content;

const isScore = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export const stats = { store: 0, fetched: 0, failed: 0, requests: 0 };

// Scores fetched from the v2 API (items TIDAL hasn't put in its store), and ids that have none
const fetched = { track: new Map<string, number | null>(), album: new Map<string, number | null>() };
const queued = { track: new Set<string>(), album: new Set<string>() };

let onFetched = () => {};
/** Called once fetched scores are in, to draw them */
export const setOnFetched = (callback: () => void) => (onFetched = callback);

let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let stopped = false;
unloads.add(() => {
	stopped = true;
	clearTimeout(timer);
});

const fetchBatch = async (kind: Kind, ids: string[]) => {
	const countryCode = redux.store.getState().session?.countryCode ?? "US";
	const url = `${V2}${kind}s?countryCode=${countryCode}&filter[id]=${ids.join(",")}`;
	stats.requests++;
	const headers = { ...(await TidalApi.getAuthHeaders()), accept: "application/vnd.api+json" };
	const res = await fetch(url, { headers });
	if (!res.ok) throw new Error(`HTTP ${res.status} for ${kind}s`);
	const doc = (await res.json()) as { data?: { id: string; attributes?: { popularity?: unknown } }[] };
	const found = new Set<string>();
	for (const item of doc.data ?? []) {
		const score = item.attributes?.popularity;
		if (!isScore(score)) continue;
		fetched[kind].set(String(item.id), Math.round(score * 100));
		found.add(String(item.id));
		stats.fetched++;
	}
	for (const id of ids) if (!found.has(id)) fetched[kind].set(id, null);
};

// One request at a time, a short gap between them, so TIDAL never sees a burst
const drain = async () => {
	if (running) return;
	running = true;
	try {
		for (;;) {
			const kind: Kind | undefined = queued.track.size > 0 ? "track" : queued.album.size > 0 ? "album" : undefined;
			if (kind === undefined || stopped) break;
			const ids = [...queued[kind]].slice(0, BATCH);
			for (const id of ids) queued[kind].delete(id);
			try {
				await fetchBatch(kind, ids);
			} catch (err) {
				stats.failed += ids.length;
				for (const id of ids) fetched[kind].set(id, null);
				logEvent(`fetch failed: ${(err as Error).message}`);
				trace.warn("Could not fetch popularity", err);
			}
			if (!stopped) onFetched();
			await new Promise((resolve) => setTimeout(resolve, GAP_MS));
		}
	} finally {
		running = false;
	}
};

const queue = (kind: Kind, id: string) => {
	if (fetched[kind].has(id) || queued[kind].has(id)) return;
	queued[kind].add(id);
	clearTimeout(timer);
	timer = setTimeout(drain, 150);
};

/** TIDAL's score (0 to 100) for a track. undefined while it's being fetched, null when TIDAL has none */
export const trackScore = (id: string): number | null | undefined => {
	const item = content().mediaItems[id]?.item as { popularity?: unknown } | undefined;
	if (isScore(item?.popularity)) {
		stats.store++;
		return item.popularity;
	}
	if (fetched.track.has(id)) return fetched.track.get(id);
	queue("track", id);
	return undefined;
};

/** TIDAL's score (0 to 100) for an album. undefined while it's being fetched, null when TIDAL has none */
export const albumScore = (id: string): number | null | undefined => {
	const album = content().albums[id] as { popularity?: unknown } | undefined;
	if (isScore(album?.popularity)) {
		stats.store++;
		return album.popularity;
	}
	if (fetched.album.has(id)) return fetched.album.get(id);
	queue("album", id);
	return undefined;
};

// #region Relative scale
// The store is immutable: a new mediaItems / albums object means new data, so the maxima are worked out again only then
type MaxCache = { source: object | undefined; values: Map<string, number> };
const albumTrackMax: MaxCache = { source: undefined, values: new Map() };
const artistTrackMax: MaxCache = { source: undefined, values: new Map() };
const artistAlbumMax: MaxCache = { source: undefined, values: new Map() };

const artistIds = (item: { artist?: { id?: unknown }; artists?: { id?: unknown }[] }) => {
	const ids = new Set<string>();
	if (item.artist?.id != null) ids.add(String(item.artist.id));
	for (const artist of item.artists ?? []) if (artist?.id != null) ids.add(String(artist.id));
	return ids;
};

const raise = (values: Map<string, number>, key: string, score: number) => {
	if (score > (values.get(key) ?? 0)) values.set(key, score);
};

const refreshTrackMaxima = () => {
	const mediaItems = content().mediaItems;
	if (albumTrackMax.source === mediaItems) return;
	albumTrackMax.source = artistTrackMax.source = mediaItems;
	albumTrackMax.values.clear();
	artistTrackMax.values.clear();
	for (const key in mediaItems) {
		const item = mediaItems[key]?.item as any;
		if (!item || !isScore(item.popularity)) continue;
		if (item.album?.id != null) raise(albumTrackMax.values, String(item.album.id), item.popularity);
		for (const artistId of artistIds(item)) raise(artistTrackMax.values, artistId, item.popularity);
	}
};

const refreshAlbumMaxima = () => {
	const albums = content().albums;
	if (artistAlbumMax.source === albums) return;
	artistAlbumMax.source = albums;
	artistAlbumMax.values.clear();
	for (const key in albums) {
		const album = albums[key] as any;
		if (!album || !isScore(album.popularity)) continue;
		for (const artistId of artistIds(album)) raise(artistAlbumMax.values, artistId, album.popularity);
	}
};

/** The most popular track of an album, among those TIDAL has loaded */
export const albumTopTrack = (albumId: string) => {
	refreshTrackMaxima();
	return albumTrackMax.values.get(albumId);
};

/** The most popular track of an artist, among those TIDAL has loaded */
export const artistTopTrack = (artistId: string) => {
	refreshTrackMaxima();
	return artistTrackMax.values.get(artistId);
};

/** The most popular album of an artist, among those TIDAL has loaded */
export const artistTopAlbum = (artistId: string) => {
	refreshAlbumMaxima();
	return artistAlbumMax.values.get(artistId);
};

/** The main artist of an album in the store */
export const albumArtist = (albumId: string) => {
	const album = content().albums[albumId] as any;
	return album?.artist?.id != null ? String(album.artist.id) : album?.artists?.[0]?.id != null ? String(album.artists[0].id) : undefined;
};
// #endregion
