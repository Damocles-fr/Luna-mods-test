import type { GroupStats, TrackResult } from "./match";
import { kindsOf, norm, normFull, normName, sameKinds, VARIOUS } from "./normalize";
import { logLine } from "./status";
import { albumsByBarcode, albumsById, artistAlbums, searchAlbums, StopError, type TidalAlbum, type TidalArtist } from "./tidal";

/** How the TIDAL album was found, from the most to the least certain */
export type AlbumVia = "barcode" | "link" | "title" | "isrc" | "search" | "refresh";
export type AlbumResult = { id: string; title: string; pop: number | null; type: string | null; via: AlbumVia };

const RANK: Record<AlbumVia, number> = { barcode: 0, link: 1, refresh: 2, title: 3, isrc: 4, search: 5 };

const folderOf = (path: string) => path.replace(/[\\/][^\\/]*$/, "");
const popOf = (a: TidalAlbum) => a.pop ?? -1;

/** A local album: the files of one folder with the same ALBUM tag */
export const localAlbumKey = (r: TrackResult) =>
	r.track.album.trim() ? `${folderOf(r.track.path).toLowerCase()}\u0000${norm(r.track.album)}` : "";

const localAlbums = (results: TrackResult[]) => {
	const locals = new Map<string, TrackResult[]>();
	for (const r of results) {
		const key = localAlbumKey(r);
		if (key) (locals.get(key) ?? locals.set(key, []).get(key)!).push(r);
	}
	return locals;
};

/** Same album title, and same kind (a live album only for a local live album) */
const sameTitle = (a: TidalAlbum, title: string) => norm(a.title) === norm(title) && sameKinds(kindsOf(a.title, a.version), kindsOf(title));

/**
 * Picks the TIDAL album of one local album among its editions:
 * - the values (id, popularity, type) are those of the most popular edition (deluxe, remaster, anniversary...),
 *   like TIDAL_TRACKID and the track popularity;
 * - a single with the same name is ignored for a local album of 3 files or more, when a real album or EP exists.
 */
const pick = (files: TrackResult[], versions: TidalAlbum[], via: AlbumVia, sure?: TidalAlbum): AlbumResult | undefined => {
	let list = [...new Map(versions.map((v) => [v.id, v])).values()];
	// The album given by the barcode or the TIDAL link is kept even when it is a single
	if (files.length >= 3 && list.some((v) => v.type !== "SINGLE")) list = list.filter((v) => v.type !== "SINGLE" || v.id === sure?.id);
	if (!list.length) return undefined;
	const best = [...list].sort((a, b) => popOf(b) - popOf(a) || Number(b.id === sure?.id) - Number(a.id === sure?.id))[0];
	return { id: best.id, title: best.title, pop: best.pop, type: best.type, via };
};

/**
 * The TIDAL album of each local album of one group (album artist), in this order:
 * 1. its barcode (UPC / BARCODE tag), plus the other editions of the same title in the artist's discography;
 * 2. the album of the file's own TIDAL track (TIDAL link in COMMENT), plus the other editions;
 * 3. the same title in the album artist's discography (not for compilations: they are not in the track artist's discography);
 * 4. the album of the file's ISRC on TIDAL, when its title is the same.
 * Albums still unknown are looked for across groups at the end of the run (completeAlbums).
 */
export const matchAlbums = async (results: TrackResult[], artist: TidalArtist | undefined, stats: GroupStats) => {
	const locals = localAlbums(results);
	if (!locals.size) return;

	const codes = [...new Set([...locals.values()].flatMap((rs) => rs.flatMap((r) => r.track.upcs)))];
	const byCode = codes.length ? await albumsByBarcode(codes) : new Map<string, TidalAlbum>();
	let discography: TidalAlbum[] = [];
	if (artist && [...locals.values()].some((rs) => !rs[0].track.compilation)) {
		const d = await artistAlbums(artist.id);
		discography = d.albums;
		stats.albumPages = d.pages;
	}

	for (const files of locals.values()) {
		const title = files[0].track.album;
		const compilation = files.every((r) => r.track.compilation);
		const editions = compilation ? [] : discography.filter((a) => sameTitle(a, title));

		// 1. Barcode, only when the files agree: in a home-made compilation ("B-Sides & Rarities") each file can carry the
		// barcode of the release it comes from, which is not the album
		const votes = new Map<string, { album: TidalAlbum; n: number }>();
		let withCode = 0;
		for (const r of files) {
			if (r.track.upcs.length) withCode++;
			for (const album of new Map(
				r.track.upcs
					.map((c) => byCode.get(c))
					.filter((a): a is TidalAlbum => !!a)
					.map((a) => [a.id, a]),
			).values()) {
				const v = votes.get(album.id) ?? votes.set(album.id, { album, n: 0 }).get(album.id)!;
				v.n++;
			}
		}
		const top = [...votes.values()].sort((a, b) => b.n - a.n)[0];
		const fromCode = top && (withCode === 1 || top.n * 2 > withCode) ? top.album : undefined;
		if (fromCode) {
			const same = editions.filter((a) => norm(a.title) === norm(fromCode!.title));
			const album = pick(files, [fromCode, ...same], "barcode", fromCode);
			if (album) for (const r of files) r.album = album;
			continue;
		}

		// 2. The album of the files' own TIDAL track (link in COMMENT): reliable even when the titles differ,
		// as long as the files that have a link agree on one album
		const linked = new Map<string, TidalAlbum>();
		for (const r of files) for (const o of r.ownAlbums ?? []) if (o.via === "link") linked.set(o.album.id, o.album);
		const linkedSame = [...linked.values()].filter((a) => sameTitle(a, title));
		const fromLink = linkedSame.length ? linkedSame : linked.size === 1 ? [...linked.values()] : [];
		if (fromLink.length) {
			const album = pick(files, [...fromLink, ...editions.filter((a) => norm(a.title) === norm(fromLink[0].title))], "link", fromLink[0]);
			if (album) for (const r of files) r.album = album;
			continue;
		}

		// The next ways rest on the title only: not for a local album where no song was found on TIDAL
		// (a misfiled file, "Breaking Benjamin - The Diary of Jane" in "The Kinks\\Phobia", must not get The Kinks' album)
		if (!files.some((r) => r.chosen)) continue;

		// 3. Same title in the discography
		const byTitle = pick(files, editions, "title");
		if (byTitle) {
			for (const r of files) r.album = byTitle;
			continue;
		}

		// 4. Album of the ISRC's recording, same title only (an ISRC also lives on compilations)
		const fromIsrc = [
			...new Map(
				files.flatMap((r) => (r.ownAlbums ?? []).filter((o) => o.via === "isrc" && sameTitle(o.album, title)).map((o) => [o.album.id, o.album])),
			).values(),
		];
		const album = pick(files, fromIsrc, "isrc");
		if (album) for (const r of files) r.album = album;
	}
};

const isVarious = (name: string) => VARIOUS.test(name.trim()) || normName(name) === "various artists";

/**
 * End of the run, across groups:
 * - a compilation's files are spread over many groups (one per track artist): every file of a local album gets the
 *   album found with the most certain method (barcode, TIDAL link...), then the most often;
 * - albums still unknown: one album search on TIDAL (title), kept only when exactly one album has the same title and
 *   the right artist ("Various Artists" for a compilation). Values are then read in WW.
 */
export const completeAlbums = async (results: TrackResult[]) => {
	const locals = localAlbums(results);
	const unknown: TrackResult[][] = [];
	for (const files of locals.values()) {
		const found = files.map((r) => r.album).filter((a): a is AlbumResult => !!a);
		if (!found.length) {
			// Quick run: albums whose files were all refreshed by id are left for the next complete run
			if (files.some((r) => r.chosen && r.source !== "refresh")) unknown.push(files);
			continue;
		}
		const count = new Map<string, number>();
		for (const a of found) count.set(a.id, (count.get(a.id) ?? 0) + 1);
		const best = [...found].sort((a, b) => RANK[a.via] - RANK[b.via] || (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0))[0];
		for (const r of files) r.album = best;
	}
	if (!unknown.length) return 0;

	let found = 0;
	const picked = new Map<TrackResult[], string>();
	for (const files of unknown) {
		const title = files[0].track.album;
		const compilation = files.every((r) => r.track.compilation);
		const artistIds = new Set(files.map((r) => r.artist?.id).filter((id): id is string => !!id));
		const names = new Set(files.map((r) => normName(r.track.albumArtist || r.track.groupName)).filter((n) => n));
		try {
			const res = await searchAlbums(compilation ? title : `${files[0].track.albumArtist || files[0].track.groupName} ${title}`);
			const ok = res.albums.filter((a) => {
				if (!sameTitle(a, title)) return false;
				const by = a.artistIds.map((id) => res.artists.get(id)?.name ?? "");
				if (compilation) return by.some(isVarious);
				return a.artistIds.some((id) => artistIds.has(id)) || by.some((n) => names.has(normName(n)));
			});
			const strict = ok.filter((a) => normFull(a.title, a.version) === normFull(title));
			const one = strict.length === 1 ? strict[0] : ok.length === 1 ? ok[0] : undefined;
			if (one) picked.set(files, one.id);
		} catch (err) {
			if (err instanceof StopError) throw err;
			logLine(`Album search failed for ${title}: ${(err as Error).message}`);
		}
	}
	if (!picked.size) return 0;
	// Popularity in WW
	const ww = await albumsById([...picked.values()]);
	for (const [files, id] of picked) {
		const a = ww.get(id);
		if (!a) continue;
		const album: AlbumResult = { id: a.id, title: a.title, pop: a.pop, type: a.type, via: "search" };
		for (const r of files) r.album = album;
		found++;
	}
	return found;
};
