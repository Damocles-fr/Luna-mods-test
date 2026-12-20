import { localAlbumKey } from "./albums";
import type { TrackResult } from "./match";
import { keyOf, round3 } from "./normalize";
import { storage } from "./storage";

/** Fields this plugin writes (through Mp3tag), in the order of the import file. Nothing else is ever written */
export const FIELDS = [
	"TIDAL_POPULARITY_WW",
	"TIDAL_TRACKID",
	"TIDAL_POPULARITY_DATE",
	"TIDAL_KEY",
	"TIDAL_BPM",
	"TIDAL_MOOD",
	"TIDAL_EXPLICIT",
	"TIDAL_AI",
	"TIDAL_ALBUMID",
	"TIDAL_ALBUM_POPULARITY",
	"TIDAL_ALBUM_TYPE",
	"TIDAL_ARTISTID",
	"TIDAL_ARTIST_POPULARITY",
	"TIDAL_ARTIST_FOLLOWERS",
] as const;
type Field = (typeof FIELDS)[number];

/** Separator in the import file: "|" cannot appear in a Windows path */
const SEP = "|";
export const MP3TAG_FORMAT = ["%_path%", ...FIELDS.map((f) => `%${f}%`)].join(SEP);

export type Decision = { write: boolean; reason: string; values?: Record<Field, string> };

/** ALBUM / EP / SINGLE → Album / EP / Single */
const albumType = (t?: string | null) => (!t ? "" : t === "EP" ? "EP" : t.charAt(0) + t.slice(1).toLowerCase());

const today = () => new Date().toISOString().slice(0, 10);

/** A saved number setting, kept within its limits (a damaged value gives the default) */
export const setting = (v: unknown, def: number, min: number, max: number) => {
	const n = Math.round(Number(v));
	return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
};
export const thresholds = () => ({
	recent: setting(storage.recentThreshold, 1, 1, 20),
	old: setting(storage.oldThreshold, 4, 1, 30),
});

const ALBUM_FIELDS = ["TIDAL_ALBUMID", "TIDAL_ALBUM_POPULARITY", "TIDAL_ALBUM_TYPE"] as const;
const ARTIST_FIELDS = ["TIDAL_ARTISTID", "TIDAL_ARTIST_POPULARITY", "TIDAL_ARTIST_FOLLOWERS"] as const;

const valuesOf = (r: TrackResult): Record<Field, string> => {
	const t = r.chosen!;
	const [key, scale] = (t.key ?? "").split("|");
	const values: Record<Field, string> = {
		TIDAL_POPULARITY_WW: String(t.pop ?? ""),
		TIDAL_TRACKID: t.id,
		TIDAL_POPULARITY_DATE: today(),
		TIDAL_KEY: keyOf(key, scale) ?? "",
		TIDAL_BPM: t.bpm ? String(t.bpm) : "",
		TIDAL_MOOD: (t.mood ?? []).join("; "),
		TIDAL_EXPLICIT: t.explicit ? "Explicit" : "",
		TIDAL_AI: t.ai ? "AI" : "",
		...groupValues(r),
	};
	return values;
};

/** Album and artist fields of a file (also for a file whose track was not found) */
const groupValues = (r: TrackResult) => {
	const values: Record<(typeof ALBUM_FIELDS)[number] | (typeof ARTIST_FIELDS)[number], string> = {
		TIDAL_ALBUMID: r.album?.id ?? "",
		TIDAL_ALBUM_POPULARITY: r.album?.pop != null ? String(r.album.pop) : "",
		TIDAL_ALBUM_TYPE: albumType(r.album?.type),
		TIDAL_ARTISTID: r.artist?.id ?? "",
		TIDAL_ARTIST_POPULARITY: r.artist?.pop != null ? String(r.artist.pop) : "",
		TIDAL_ARTIST_FOLLOWERS: r.artist?.followers != null ? String(round3(r.artist.followers)) : "",
	};
	// Album or artist not found this time (search miss, album gone...): the file keeps the values it has, they are never erased
	const old = r.track.old;
	if (!r.album && old.TIDAL_ALBUMID) for (const f of ALBUM_FIELDS) values[f] = old[f] ?? "";
	if (!r.artist && old.TIDAL_ARTISTID) for (const f of ARTIST_FIELDS) values[f] = old[f] ?? "";
	return values;
};

/** Should this file be rewritten? Empty or 0 always; recent tracks from 1 point; older tracks from 4 points (settings) */
export const decide = (r: TrackResult): Decision => {
	if (!r.chosen || r.chosen.pop === null) return { write: false, reason: r.error ? "error" : (r.note ?? "not found") };
	const values = valuesOf(r);
	const old = r.track.old;
	const oldPop = Number(old.TIDAL_POPULARITY_WW);
	if (!old.TIDAL_POPULARITY_WW || !Number.isFinite(oldPop) || oldPop === 0) return { write: true, reason: "new", values };
	const changed = FIELDS.filter((f) => f !== "TIDAL_POPULARITY_DATE" && (old[f] ?? "") !== values[f]);
	if (changed.length === 0) return { write: false, reason: "unchanged" };
	if (storage.writeMode === "exact") return { write: true, reason: `changed: ${changed.join(", ")}`, values };
	const diff = Math.abs(Number(values.TIDAL_POPULARITY_WW) - oldPop);
	const recent = r.track.year !== undefined && r.track.year >= new Date().getFullYear() - 1;
	const threshold = recent ? thresholds().recent : thresholds().old;
	if (diff >= threshold) return { write: true, reason: `${recent ? "recent" : "older"} track, ${diff} point(s)`, values };
	// Album and artist values: rewrite on their own only for a real move (5 points, or 10 % more or fewer followers)
	const moved = (f: Field, points: number) => old[f] && values[f] && Math.abs(Number(values[f]) - Number(old[f])) >= points;
	if (moved("TIDAL_ALBUM_POPULARITY", 5)) return { write: true, reason: "album popularity moved 5 points or more", values };
	if (moved("TIDAL_ARTIST_POPULARITY", 5)) return { write: true, reason: "artist popularity moved 5 points or more", values };
	const oldF = Number(old.TIDAL_ARTIST_FOLLOWERS);
	const newF = Number(values.TIDAL_ARTIST_FOLLOWERS);
	if (oldF > 0 && newF > 0 && Math.abs(newF - oldF) / oldF >= 0.1) return { write: true, reason: "artist followers moved 10 % or more", values };
	// A field we have now but the file doesn't (new in a later plugin version)
	const missing = FIELDS.filter((f) => f !== "TIDAL_POPULARITY_DATE" && !old[f] && values[f]);
	if (missing.length) return { write: true, reason: `missing: ${missing.join(", ")}`, values };
	return { write: false, reason: `below threshold (${diff} < ${threshold})` };
};

type Row = { r: TrackResult; d: Decision };

/**
 * One value for all the files of a local album (same folder, same ALBUM tag), and for all the files of one TIDAL artist.
 * Files are decided one by one first, so without this, a file rewritten for its own track (or newly added) would get this
 * month's album value while the other files of the album keep last month's. Here the album value changes for every file
 * of the album at once (Exact rule: any difference; Normal rule: 5 points or more, or 10 % of followers), or for none:
 * - a file written anyway gets the album's value;
 * - a file whose album value differs from the album's value is written too, its own track values left as they are
 *   (also a file whose track was not found on TIDAL).
 */
const align = (
	rows: Row[],
	fields: readonly Field[],
	keyOf: (r: TrackResult) => string,
	changed: (n: string[], o: string[]) => boolean,
	what: string,
	foundAlbums: Set<string>,
) => {
	const groups = new Map<string, Row[]>();
	for (const row of rows) {
		const key = keyOf(row.r);
		if (key) (groups.get(key) ?? groups.set(key, []).get(key)!).push(row);
	}
	const joined = (rec: Record<string, string>) => fields.map((f) => rec[f] ?? "").join("|");
	const mostCommon = (list: string[]) => {
		const n = new Map<string, number>();
		for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
		return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
	};
	for (const group of groups.values()) {
		const fresh = mostCommon(group.map(({ r }) => joined(groupValues(r))).filter((v) => !v.startsWith("|")));
		if (!fresh) continue;
		const old = mostCommon(group.map(({ r }) => joined(r.track.old)).filter((v) => !v.startsWith("|")));
		const target = !old || changed(fresh.split("|"), old.split("|")) ? fresh : old;
		const values = target.split("|");
		for (const row of group) {
			if (row.d.write && row.d.values) {
				fields.forEach((f, i) => (row.d.values![f] = values[i]));
			} else if (joined(row.r.track.old) !== target && (row.r.chosen || foundAlbums.has(localAlbumKey(row.r)))) {
				// (a file not found gets the values only when songs of its local album were found: a lone misfiled file gets nothing)
				// Only the group fields change: the file's own track fields are written back as they are
				const v = Object.fromEntries(FIELDS.map((f) => [f, row.r.track.old[f] ?? ""])) as Record<Field, string>;
				fields.forEach((f, i) => (v[f] = values[i]));
				row.d = { write: true, reason: `${what} value aligned with the other files${row.d.reason ? ` (track: ${row.d.reason})` : ""}`, values: v };
			}
		}
	}
};

const moved = (n: string, o: string, points: number) => n !== "" && o !== "" && Math.abs(Number(n) - Number(o)) >= points;

/** Decisions for every file, then one album value per local album and one artist value per artist */
export const decideAll = (results: TrackResult[]): Row[] => {
	const rows = results.map((r) => ({ r, d: decide(r) }));
	const exact = storage.writeMode === "exact";
	const foundAlbums = new Set(results.filter((r) => r.chosen).map(localAlbumKey));
	foundAlbums.delete("");
	align(
		rows,
		ALBUM_FIELDS,
		localAlbumKey,
		(n, o) => (exact ? n.join("|") !== o.join("|") : moved(n[1], o[1], 5) || (o[1] === "" && n[1] !== "")),
		"album",
		foundAlbums,
	);
	align(
		rows,
		ARTIST_FIELDS,
		(r) => r.artist?.id ?? r.track.old.TIDAL_ARTISTID ?? "",
		(n, o) =>
			exact
				? n.join("|") !== o.join("|")
				: moved(n[1], o[1], 5) || (Number(o[2]) > 0 && Number(n[2]) > 0 && Math.abs(Number(n[2]) - Number(o[2])) / Number(o[2]) >= 0.1),
		"artist",
		foundAlbums,
	);
	return rows;
};

/** Lines for Mp3tag's Convert > Text file - Tag, matched to files by %_path% */
export const importFile = (rows: { r: TrackResult; d: Decision }[]) => {
	const lines: string[] = [];
	const skipped: string[] = [];
	for (const { r, d } of rows) {
		if (!d.write || !d.values) continue;
		// A path with the separator or a line break would break the line (impossible on Windows, possible on Linux)
		if (/[|\r\n]/.test(r.track.path)) {
			skipped.push(r.track.path);
			continue;
		}
		lines.push([r.track.path, ...FIELDS.map((f) => d.values![f].replace(/[|\r\n]/g, " "))].join(SEP));
	}
	return { text: lines.join("\r\n"), skipped };
};

const csvCell = (v: unknown) => {
	const s = v === undefined || v === null ? "" : String(v);
	return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One line per file: what was found, the value, whether it is written and why */
export const reportFile = (rows: { r: TrackResult; d: Decision }[]) => {
	const header = [
		"path",
		"album artist",
		"title",
		"isrc",
		"status",
		"source",
		"candidates",
		"old value",
		"new value",
		"write",
		"reason",
		"tidal id",
		"tidal title",
		"tidal version",
		"tidal isrc",
		"album popularity",
		"album type",
		"tidal album",
		"error or note",
		"closest on tidal (not found)",
	];
	const lines = rows.map(({ r, d }) =>
		[
			r.track.path,
			r.track.albumArtist || r.track.groupName,
			r.track.title,
			r.track.isrcs.join(" "),
			r.chosen ? "found" : r.error ? "error" : "not found",
			r.source ?? "",
			r.candidates,
			r.track.old.TIDAL_POPULARITY_WW ?? "",
			r.chosen?.pop ?? "",
			d.write ? "yes" : "no",
			d.reason,
			r.chosen?.id ?? "",
			r.chosen?.title ?? "",
			r.chosen?.version ?? "",
			r.chosen?.isrc ?? "",
			r.album?.pop ?? "",
			albumType(r.album?.type),
			r.album ? `${r.album.title} (${r.album.id}, by ${r.album.via})` : "",
			[r.error ?? r.note, r.chosen ? "" : r.isrcElsewhere].filter((x) => x).join(" · "),
			r.chosen ? "" : (r.suggestions ?? []).join(" / "),
		]
			.map(csvCell)
			.join(";"),
	);
	return [header.join(";"), ...lines].join("\r\n");
};
