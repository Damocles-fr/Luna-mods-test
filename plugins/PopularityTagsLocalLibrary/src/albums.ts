import type { GroupStats, TrackResult } from "./match";
import { kindsOf, norm, normFull, sameKinds } from "./normalize";
import { albumsByBarcode, artistAlbums, type TidalAlbum, type TidalArtist } from "./tidal";

export type AlbumResult = { id: string; title: string; pop: number | null; type: string | null; via: "barcode" | "title" };

const folderOf = (path: string) => path.replace(/[\\/][^\\/]*$/, "");
const popOf = (a: TidalAlbum) => a.pop ?? -1;

/**
 * The TIDAL album of each local album (files of one folder with the same ALBUM tag):
 * - identity: its barcode (UPC / BARCODE tag), else the edition with the same title and version, else the most popular edition;
 * - popularity: the most popular edition of that album (deluxe, remaster, anniversary...), like for tracks.
 *   Live, remix, acoustic... albums only match a local album of the same kind;
 * - a single with the same name is ignored for a local album of 3 files or more, when a real album or EP exists.
 */
export const matchAlbums = async (results: TrackResult[], artist: TidalArtist | undefined, stats: GroupStats) => {
	const locals = new Map<string, TrackResult[]>();
	for (const r of results) {
		if (!r.track.album.trim()) continue;
		const key = `${folderOf(r.track.path).toLowerCase()}\u0000${norm(r.track.album)}`;
		(locals.get(key) ?? locals.set(key, []).get(key)!).push(r);
	}
	if (!locals.size) return;

	const codes = [...new Set([...locals.values()].flatMap((rs) => rs.flatMap((r) => r.track.upcs)))];
	const byCode = codes.length ? await albumsByBarcode(codes) : new Map<string, TidalAlbum>();
	let discography: TidalAlbum[] = [];
	if (artist) {
		const d = await artistAlbums(artist.id);
		discography = d.albums;
		stats.albumPages = d.pages;
	}

	for (const files of locals.values()) {
		const title = files[0].track.album;
		const kinds = kindsOf(title);
		let fromCode: TidalAlbum | undefined;
		for (const r of files) for (const c of r.track.upcs) fromCode ??= byCode.get(c);

		let versions = discography.filter((a) => norm(a.title) === norm(title) && sameKinds(kindsOf(a.title, a.version), kinds));
		if (fromCode && !versions.some((v) => v.id === fromCode!.id)) versions.push(fromCode);
		if (files.length >= 3 && versions.some((v) => v.type !== "SINGLE"))
			versions = versions.filter((v) => v.type !== "SINGLE" || v.id === fromCode?.id);
		if (!versions.length) continue;

		const best = [...versions].sort((a, b) => popOf(b) - popOf(a))[0];
		const edition = fromCode ?? versions.find((v) => normFull(v.title, v.version) === normFull(title)) ?? best;
		const album: AlbumResult = {
			id: edition.id,
			title: edition.title,
			pop: best.pop ?? edition.pop,
			type: edition.type,
			via: fromCode ? "barcode" : "title",
		};
		for (const r of files) r.album = album;
	}
};
