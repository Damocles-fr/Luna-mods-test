import { listAudioFiles, readTagsBatch, type TagResult } from "./files.native";
import { isrcsOf, normLoose, tidalIdOf, VARIOUS } from "./normalize";
import { logLine, setDetail, setProgress } from "./status";
import { api, StopError } from "./tidal";

/** One local file, as read from its tags */
export type LocalTrack = {
	path: string;
	title: string;
	artist: string;
	albumArtist: string;
	album: string;
	isrcs: string[];
	/** UPC / barcode of its album (from UPC or BARCODE) */
	upcs: string[];
	/** TIDAL id from a TIDAL link in COMMENT */
	commentId?: string;
	/** Release year (from ORIGINALDATE, DATE, YEAR...), for the "recent track" rule */
	year?: number;
	/** Current values of our TIDAL_* fields */
	old: Record<string, string>;
	/** Group (catalogue) the file belongs to: the album artist, or the track's main artist for compilations and an empty ALBUMARTIST */
	groupName: string;
	/** Compilation ("Various Artists"...): artist fields come from the track's own main artist, and the album is not looked for
	 * in that artist's discography (barcode, the file's TIDAL link or ISRC, or an album search instead) */
	compilation: boolean;
};

const first = (fields: Record<string, string[]>, ...names: string[]) => {
	for (const n of names) if (fields[n]?.length) return fields[n][0];
	return "";
};

/** Main artist of an ARTIST value: first of several (";"), without "feat. ..." */
const mainArtist = (artist: string) =>
	artist
		.split(";")[0]
		.replace(/\s+(feat\.?|ft\.?|featuring)\s.*$/i, "")
		.trim();

/** Release year of the song: the original date first (a 2025 remaster of a 1970 song is not a recent track) */
const yearOf = (fields: Record<string, string[]>) => {
	for (const n of ["ORIGINALDATE", "ORIGINALYEAR", "ORIGYEAR", "RELEASEDATE", "DATE", "YEAR"]) {
		const years = (fields[n] ?? []).map((v) => /\b(19|20)\d{2}\b/.exec(v)?.[0]).filter((y): y is string => !!y);
		if (years.length) return Math.min(...years.map(Number));
	}
	return undefined;
};

const toLocal = (r: TagResult): LocalTrack | undefined => {
	const f = r.fields;
	if (!f) return undefined;
	const title = first(f, "TITLE");
	const artist = first(f, "ARTIST");
	const albumArtistTag = first(f, "ALBUMARTIST", "ALBUM ARTIST");
	const compilation = VARIOUS.test(albumArtistTag.trim());
	const groupName = compilation || albumArtistTag.trim() === "" ? mainArtist(artist) : albumArtistTag.trim();
	const old: Record<string, string> = {};
	for (const [k, v] of Object.entries(f)) if (k.startsWith("TIDAL_") && v.length) old[k] = v[0];
	return {
		path: r.path,
		title,
		artist,
		albumArtist: albumArtistTag,
		album: first(f, "ALBUM"),
		isrcs: isrcsOf(f.ISRC),
		upcs: [...new Set([...(f.UPC ?? []), ...(f.BARCODE ?? [])].flatMap((v) => v.match(/\d{8,14}/g) ?? []))],
		commentId: tidalIdOf([...(f.COMMENT ?? []), ...(f.DESCRIPTION ?? [])]),
		year: yearOf(f),
		old,
		groupName,
		compilation,
	};
};

export type ScanResult = { tracks: LocalTrack[]; unreadable: { path: string; error: string }[]; noTitle: string[]; folderErrors: string[] };

/** Lists the library folders and reads every file's tags (read only) */
export const scanLibrary = async (folders: string[]): Promise<ScanResult> => {
	setDetail("Listing files…");
	setProgress(null);
	const { files, errors, skippedLinks } = await listAudioFiles(folders);
	for (const e of errors.slice(0, 20)) logLine(`Folder problem: ${e}`);
	if (errors.length > 20) logLine(`… ${errors.length - 20} more folder problems (in the summary)`);
	if (skippedLinks) logLine(`${skippedLinks} links or junctions not followed`);
	logLine(`${files.length} .flac/.mp3 files found`);
	const tracks: LocalTrack[] = [];
	const unreadable: ScanResult["unreadable"] = [];
	const noTitle: string[] = [];
	const batch = 200;
	for (let i = 0; i < files.length; i += batch) {
		if (api.stopped) throw new StopError();
		setDetail(`Reading tags: ${i} / ${files.length} files`);
		setProgress(files.length ? i / files.length : 0);
		for (const r of await readTagsBatch(folders, files.slice(i, i + batch))) {
			if (r.error) {
				unreadable.push({ path: r.path, error: r.error });
				continue;
			}
			const t = toLocal(r);
			if (!t || !t.title || !t.groupName) noTitle.push(r.path);
			else tracks.push(t);
		}
	}
	setProgress(1);
	return { tracks, unreadable, noTitle, folderErrors: errors };
};

/** Files grouped by album artist (or by artist for compilations). Spellings of one name ("The Mamas & the Papas",
 * "The Mama's and The Papa's") make one group */
export const groupTracks = (tracks: LocalTrack[]) => {
	const groups = new Map<string, { name: string; tracks: LocalTrack[] }>();
	for (const t of tracks) {
		const key = normLoose(t.groupName);
		if (!groups.has(key)) groups.set(key, { name: t.groupName, tracks: [] });
		groups.get(key)!.tracks.push(t);
	}
	return [...groups.values()];
};
