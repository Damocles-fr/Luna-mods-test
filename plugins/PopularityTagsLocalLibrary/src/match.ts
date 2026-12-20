import { matchAlbums, type AlbumResult } from "./albums";
import type { LocalTrack } from "./library";
import { kindsOf, norm, normFull, normName, sameKinds, similarity } from "./normalize";
import { logLine } from "./status";
import {
	artistsById,
	catalogue,
	searchArtists,
	searchTrackIds,
	StopError,
	tracksById,
	tracksByIsrc,
	type TidalAlbum,
	type TidalArtist,
	type TidalTrack,
	type TrackBatch,
} from "./tidal";

export type Source = "catalogue" | "isrc" | "id" | "search" | "refresh";

export type TrackResult = {
	track: LocalTrack;
	/** Version whose popularity is used (the most popular one) */
	chosen?: TidalTrack;
	source?: Source;
	candidates: number;
	/** Album artist on TIDAL (for compilations: the track's main artist) */
	artist?: TidalArtist;
	error?: string;
	/** Why nothing was searched */
	note?: string;
	/** TIDAL album of the file's local album */
	album?: AlbumResult;
	/** Albums of the file's own recording on TIDAL: from its TIDAL link (COMMENT) or its ISRC */
	ownAlbums?: { album: TidalAlbum; via: "link" | "isrc" }[];
	/** Not found: the closest TIDAL tracks, for a manual check in the report */
	suggestions?: string[];
};

export type GroupStats = {
	artistId?: string;
	artistFrom?: "isrc" | "search" | "search+catalogue";
	pages: number;
	complete: boolean;
	/** Pages of the artist's albums */
	albumPages?: number;
};

/** Kinds of a TIDAL version ("live", "remix"...), empty for the studio song and its remasters / editions */
const kindsOfTrack = (t: { title: string; version: string | null }) => kindsOf(t.title, t.version);

/** Can this TIDAL version give its score to this local file? Rule (Romain, 2026-12-20):
 * - studio file: any studio version of the song (remaster, deluxe, edition, radio edit...): the most popular wins;
 * - live, acoustic, demo, session, a cappella, instrumental, remix...: only a version of the same kind */
const sameKind = (localKinds: Set<string>, t: { title: string; version: string | null }) => sameKinds(localKinds, kindsOfTrack(t));

const popOf = (t: TidalTrack) => t.pop ?? -1;

/** "Title (version) [id 123, popularity 45]" */
const describe = (t: TidalTrack, why = "") =>
	`${t.title}${t.version ? ` (${t.version})` : ""} [id ${t.id}, popularity ${t.pop ?? "?"}${why ? `, ${why}` : ""}]`;

/** The closest titles of the artist's catalogue: same title first, then similar ones (at most 3) */
const closest = (title: string, pool: TidalTrack[]) => {
	const wanted = norm(title);
	const seen = new Set<string>();
	return pool
		.map((t) => ({ t, score: similarity(wanted, norm(t.title)) }))
		.filter(({ score }) => score >= 0.6)
		.sort((a, b) => b.score - a.score || popOf(b.t) - popOf(a.t))
		.filter(({ t }) => !seen.has(t.id) && !!seen.add(t.id))
		.slice(0, 3)
		.map(({ t }) => describe(t));
};

/** Titles shared by different songs of one artist (one "Intro" per album): only the file's own ISRC or TIDAL id can match them */
const GENERIC =
	/^(intro|outro|interlude|untitled|skit|hidden track|bonus track|prelude|prologue|epilogue|reprise|instrumental|track \d+|piste \d+|\d+)$/;

/** Finds the TIDAL artist of a group of files: from their ISRCs first, else by name */
const resolveArtist = async (
	name: string,
	tracks: LocalTrack[],
	isrcTracks: TidalTrack[],
	isrcArtists: Map<string, TidalArtist>,
): Promise<{ artist?: TidalArtist; from?: GroupStats["artistFrom"]; catalogueTracks?: TidalTrack[]; pages?: number; complete?: boolean }> => {
	const wanted = normName(name);
	const votes = new Map<string, number>();
	for (const t of isrcTracks)
		for (const id of t.artistIds) {
			const a = isrcArtists.get(id);
			if (a && normName(a.name) === wanted) votes.set(id, (votes.get(id) ?? 0) + 1);
		}
	if (votes.size) {
		const id = [...votes.entries()].sort((a, b) => b[1] - a[1])[0][0];
		return { artist: isrcArtists.get(id), from: "isrc" };
	}

	const found = (await searchArtists(name)).filter((a) => normName(a.name) === wanted);
	if (found.length === 0) return {};
	if (found.length === 1) return { artist: found[0], from: "search" };

	// Several artists with that name (e.g. three "AViVA"): one clearly bigger, or the one whose catalogue has the most of our titles
	const byFollowers = [...found].sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
	if ((byFollowers[0].followers ?? 0) >= 1000 && (byFollowers[0].followers ?? 0) >= 10 * (byFollowers[1].followers ?? 0))
		return { artist: byFollowers[0], from: "search" };
	const titles = new Set(tracks.map((t) => norm(t.title)));
	let best: { artist: TidalArtist; hits: number; cat: Awaited<ReturnType<typeof catalogue>> } | undefined;
	for (const a of byFollowers.slice(0, 4)) {
		const cat = await catalogue(a.id);
		const hits = new Set(cat.tracks.map((t) => norm(t.title)).filter((t) => titles.has(t))).size;
		if (!best || hits > best.hits) best = { artist: a, hits, cat };
	}
	if (!best || best.hits === 0) return {};
	return { artist: best.artist, from: "search+catalogue", catalogueTracks: best.cat.tracks, pages: best.cat.pages, complete: best.cat.complete };
};

/** Finds the most popular TIDAL version of every file of one album artist */
export const matchGroup = async (name: string, tracks: LocalTrack[]): Promise<{ results: TrackResult[]; stats: GroupStats }> => {
	const stats: GroupStats = { pages: 0, complete: true };

	// 1. ISRCs of the files: the most popular version of each ISRC, and the artist id
	const allIsrcs = [...new Set(tracks.flatMap((t) => t.isrcs))];
	const isrc: TrackBatch = allIsrcs.length ? await tracksByIsrc(allIsrcs) : { tracks: [], artists: new Map(), albums: new Map() };
	const bestByIsrc = new Map<string, TidalTrack>();
	for (const t of isrc.tracks) {
		if (!t.isrc) continue;
		const cur = bestByIsrc.get(t.isrc);
		if (!cur || popOf(t) > popOf(cur)) bestByIsrc.set(t.isrc, t);
	}

	// 2. The album artist on TIDAL
	const resolved = await resolveArtist(name, tracks, isrc.tracks, isrc.artists);
	let artist = resolved.artist;
	stats.artistId = artist?.id;
	stats.artistFrom = resolved.from;
	if (artist && (artist.pop === null || artist.followers === null)) artist = (await artistsById([artist.id])).get(artist.id) ?? artist;

	// 3. Its whole catalogue, one copy per recording
	let catTracks = resolved.catalogueTracks ?? [];
	if (artist && !resolved.catalogueTracks) {
		const cat = await catalogue(artist.id);
		catTracks = cat.tracks;
		stats.pages = cat.pages;
		stats.complete = cat.complete;
	} else if (resolved.catalogueTracks) {
		stats.pages = resolved.pages ?? 0;
		stats.complete = resolved.complete ?? true;
	}
	const byTitle = new Map<string, TidalTrack[]>();
	const byIsrc = new Map<string, TidalTrack[]>();
	for (const t of catTracks) {
		const k = norm(t.title);
		(byTitle.get(k) ?? byTitle.set(k, []).get(k)!).push(t);
		if (t.isrc) (byIsrc.get(t.isrc) ?? byIsrc.set(t.isrc, []).get(t.isrc)!).push(t);
	}

	// 4. TIDAL ids already known (link in COMMENT, TIDAL_TRACKID from an earlier run)
	const knownIds = [...new Set(tracks.flatMap((t) => [t.commentId, t.old.TIDAL_TRACKID].filter((x): x is string => !!x && /^\d+$/.test(x))))];
	const byId = new Map<string, TidalTrack>();
	const idBatch: TrackBatch = knownIds.length ? await tracksById(knownIds) : { tracks: [], artists: new Map(), albums: new Map() };
	for (const t of idBatch.tracks) byId.set(t.id, t);
	const albumsOf = (t: TidalTrack, batch: TrackBatch) => t.albumIds.map((id) => batch.albums.get(id)).filter((a): a is TidalAlbum => !!a);

	// An ISRC result counts only if it is by this artist (by id, or by name when the artist is unknown on TIDAL)
	const isOurs = (t: TidalTrack, local: LocalTrack) => {
		if (artist) return t.artistIds.includes(artist.id);
		const names = new Set([normName(name), normName(local.artist.split(";")[0])].filter((n) => n !== ""));
		const known = t.artistIds.filter((id) => isrc.artists.has(id));
		return known.length === 0 || known.some((id) => names.has(normName(isrc.artists.get(id)!.name)));
	};

	// 5. Each file: every version with the same title, or one of its ISRCs; the most popular wins
	const results: TrackResult[] = [];
	const toSearch: TrackResult[] = [];
	for (const local of tracks) {
		const exact = new Map<string, TidalTrack>(); // same recording as the file (its ISRC or its id): always kept
		const byName = new Map<string, TidalTrack>();
		const generic = GENERIC.test(norm(local.title));
		const titles = new Set(generic ? [] : [norm(local.title)]);
		const ownAlbums: NonNullable<TrackResult["ownAlbums"]> = [];
		for (const code of local.isrcs) {
			const hit = bestByIsrc.get(code);
			// A wrong ISRC in a tag would bring another artist's song: keep ISRC results by this artist (or any, when the artist is unknown)
			if (hit && isOurs(hit, local)) {
				exact.set(hit.id, hit);
				if (!generic) titles.add(norm(hit.title));
				for (const album of albumsOf(hit, isrc)) ownAlbums.push({ album, via: "isrc" });
			}
			for (const t of byIsrc.get(code) ?? []) {
				exact.set(t.id, t);
				if (!generic) titles.add(norm(t.title));
			}
		}
		for (const id of [local.commentId, local.old.TIDAL_TRACKID]) {
			const hit = id ? byId.get(id) : undefined;
			if (hit && (norm(hit.title) === norm(local.title) || titles.has(norm(hit.title)) || (hit.isrc && local.isrcs.includes(hit.isrc)))) {
				exact.set(hit.id, hit);
				// The TIDAL link in COMMENT is the file's own track, so its album is the file's album (TIDAL_TRACKID may be another version)
				if (id === local.commentId) for (const album of albumsOf(hit, idBatch)) ownAlbums.unshift({ album, via: "link" });
			}
		}
		const localKinds = kindsOf(local.title);
		const other = localKinds.size > 0;
		for (const title of titles) for (const t of byTitle.get(title) ?? []) if (sameKind(localKinds, t)) byName.set(t.id, t);

		// A different version (live, acoustic, remix...): its own recording (its ISRC or TIDAL id) when known,
		// else the same version by name ("Get Out (Hansa Session)"), else any version of that kind
		let pool: TidalTrack[];
		let ambiguous = 0;
		if (!other) pool = [...exact.values(), ...[...byName.values()].filter((t) => !exact.has(t.id))];
		else if (exact.size) pool = [...exact.values()];
		else {
			const full = normFull(local.title);
			const strict = [...byName.values()].filter((t) => normFull(t.title, t.version) === full);
			// Without an exact match, a single version of that kind is taken; several (two different concerts...) are ambiguous
			pool = strict.length ? strict : byName.size === 1 ? [...byName.values()] : [];
			if (!strict.length && byName.size > 1) ambiguous = byName.size;
		}
		const result: TrackResult = { track: local, candidates: pool.length, artist, ownAlbums };
		const withPop = pool.filter((t) => t.pop !== null);
		if (withPop.length) {
			withPop.sort(
				(a, b) => popOf(b) - popOf(a) || Number(!!b.isrc && local.isrcs.includes(b.isrc)) - Number(!!a.isrc && local.isrcs.includes(a.isrc)),
			);
			result.chosen = withPop[0];
			result.source = byName.has(result.chosen.id)
				? "catalogue"
				: bestByIsrc.get(result.chosen.isrc ?? "")?.id === result.chosen.id
					? "isrc"
					: "id";
			if (other && !exact.size && normFull(result.chosen.title, result.chosen.version) !== normFull(local.title))
				result.note = `same kind of version (${[...localKinds].join(", ")}), version details differ`;
		} else if (ambiguous) {
			result.note = `${ambiguous} ${[...localKinds].join(", ")} versions on TIDAL, none with the same details: left empty`;
			result.suggestions = [...byName.values()]
				.sort((a, b) => popOf(b) - popOf(a))
				.slice(0, 3)
				.map((t) => describe(t));
		} else if (generic) {
			result.note = "generic title (Intro, Interlude…): matched only by its ISRC or TIDAL id";
			result.suggestions = (byTitle.get(norm(local.title)) ?? [])
				.sort((a, b) => popOf(b) - popOf(a))
				.slice(0, 3)
				.map((t) => describe(t));
		} else toSearch.push(result);
		results.push(result);
	}

	// 6. Last resort: text search (FR), same title and same artist, value in WW
	for (const result of toSearch) {
		const local = result.track;
		try {
			const hits = (await searchTrackIds(`${name} ${local.title}`)).filter((h) => norm(h.title) === norm(local.title));
			const rejected: string[] = [];
			if (hits.length) {
				const { tracks: found, artists } = await tracksById(hits.slice(0, 20).map((h) => h.id));
				const names = new Set([normName(name), normName(local.artist.split(";")[0])].filter((n) => n !== ""));
				const byArtist = (t: TidalTrack) =>
					t.artistIds.some((id) => id === artist?.id || (artists.has(id) && names.has(normName(artists.get(id)!.name))));
				const ok = found.filter((t) => t.pop !== null && sameKind(kindsOf(local.title), t) && byArtist(t));
				result.candidates = ok.length;
				if (ok.length) {
					ok.sort((a, b) => popOf(b) - popOf(a));
					result.chosen = ok[0];
					result.source = "search";
					continue;
				}
				for (const t of found.sort((a, b) => popOf(b) - popOf(a)).slice(0, 3)) {
					const by = t.artistIds.map((id) => artists.get(id)?.name).filter((n) => n)[0];
					rejected.push(describe(t, !byArtist(t) ? `by ${by ?? "another artist"}` : "another kind of version"));
				}
			}
			const near = closest(local.title, catTracks);
			result.suggestions = [...near, ...rejected].slice(0, 4);
		} catch (err) {
			if (err instanceof StopError) throw err;
			result.error = (err as Error).message;
			logLine(`Search failed for ${local.title}: ${result.error}`);
		}
	}
	// 7. Albums (popularity of the most popular edition, type, id)
	await matchAlbums(results, artist, stats);
	return { results, stats };
};
