import { completeAlbums } from "./albums";
import { checkFolders, writeOutputFile } from "./files.native";
import { groupTracks, scanLibrary, type LocalTrack } from "./library";
import { matchGroup, type GroupStats, type TrackResult } from "./match";
import { decide, importFile, MP3TAG_FORMAT, reportFile, setting, thresholds } from "./output";
import { quickEligible, refreshKnown } from "./quick";
import { logLine, setDetail, setErrors, setPhase, setProgress, setRunning, status } from "./status";
import { folderList, storage } from "./storage";
import { api, StopError } from "./tidal";
import { trace } from "./unloads";

const stamp = () => {
	const d = new Date();
	const p = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};
const duration = (s: number) =>
	s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`;

export const stop = () => {
	if (!status.running) return;
	api.stopped = true;
	logLine("Stopping after the requests in progress…");
};

export type RunMode = "scan" | "full" | "quick";

/** scan: read the tags only (nothing is sent to TIDAL). full: complete matching of every file.
 * quick: files with a TIDAL_TRACKID are refreshed by id, the others (new, no value, recent) get the complete matching */
export const run = async (mode: RunMode) => {
	if (status.running) return;
	setRunning(true);
	const folders = folderList();
	const out = String(storage.outputFolder ?? "").trim();
	const name = stamp();
	status.log.length = 0;
	setErrors([]);
	setProgress(null);
	api.reset(setting(storage.parallel, 3, 1, 6));
	const started = performance.now();
	const write = (file: string, content: string, bom: boolean) => writeOutputFile(folders, out, file, content, bom);
	try {
		// 0. Folders: music folders read only, output folder outside them (checked again on the native side before every write)
		setPhase("Checking the folders");
		const check = await checkFolders(folders, out);
		if (!check.ok) {
			setErrors(check.errors);
			setPhase("Not started", "Fix the folders above");
			return;
		}
		// 1. Local files (read only)
		setPhase("Reading your files");
		const scan = await scanLibrary(folders);
		const groups = groupTracks(scan.tracks);
		const withIsrc = scan.tracks.filter((t) => t.isrcs.length).length;
		const compil = scan.tracks.filter((t) => t.compilation).length;
		const done = scan.tracks.filter((t) => t.old.TIDAL_POPULARITY_WW).length;
		logLine(
			`${scan.tracks.length} files read in ${duration((performance.now() - started) / 1000)}: ${groups.length} album artists, ${withIsrc} with ISRC, ${compil} in compilations, ${done} already have TIDAL_POPULARITY_WW`,
		);
		if (scan.unreadable.length) logLine(`${scan.unreadable.length} files could not be read (listed in the summary)`);
		if (scan.noTitle.length) logLine(`${scan.noTitle.length} files have no title or artist and are skipped (listed in the summary)`);

		const summary: Record<string, unknown> = {
			plugin: "PopularityTagsLocalLibrary",
			mode: mode === "full" ? "complete" : mode,
			writeRule: storage.writeMode === "exact" ? "exact" : { mode: "normal", ...thresholds() },
			date: new Date().toISOString(),
			folders,
			files: scan.tracks.length,
			albumArtists: groups.length,
			withIsrc,
			inCompilations: compil,
			alreadyTagged: done,
			unreadable: scan.unreadable,
			noTitleOrArtist: scan.noTitle,
			folderErrors: scan.folderErrors,
		};

		if (mode === "scan") {
			summary.quickRunCandidates = scan.tracks.filter((t) => quickEligible(t)).length;
			summary.biggestAlbumArtists = groups
				.map((g) => ({ name: g.name, files: g.tracks.length }))
				.sort((a, b) => b.files - a.files)
				.slice(0, 50);
			const path = await write(`scan-${name}.json`, JSON.stringify(summary, null, 1), false);
			logLine(`Scan summary written: ${path}`);
			setPhase("Done (scan only)", `${scan.tracks.length} files, ${groups.length} album artists`);
			return;
		}

		// 2a. Quick run: files with a TIDAL_TRACKID, refreshed by id
		const results: TrackResult[] = [];
		let toMatch = scan.tracks;
		if (mode === "quick") {
			setPhase("Refreshing known TIDAL ids");
			const q = await refreshKnown(scan.tracks);
			results.push(...q.results);
			toMatch = q.full;
			summary.refreshedById = q.results.length;
			summary.idsGoneFromTidal = q.gone;
			logLine(
				`${q.results.length} files refreshed by their TIDAL_TRACKID${q.gone ? ` (${q.gone} ids no longer on TIDAL)` : ""}, ${toMatch.length} files need the complete matching (new, no value yet, recent or id gone)`,
			);
		}

		// 2b. Complete matching, a few album artists at a time
		const matchGroups = mode === "quick" ? groupTracks(toMatch) : groups;
		setPhase(mode === "quick" ? "Matching new and recent files" : "Asking TIDAL");
		setProgress(0);
		const groupStats: (GroupStats & { name: string; files: number; error?: string })[] = [];
		let next = 0;
		let finished = 0;
		let filesDone = 0;
		const tidalStart = performance.now();
		let found = 0;
		let noArtist = 0;
		const progress = () => {
			setProgress(toMatch.length ? filesDone / toMatch.length : 1);
			const elapsed = (performance.now() - tidalStart) / 1000;
			const eta = filesDone ? (elapsed / filesDone) * (toMatch.length - filesDone) : 0;
			setDetail(
				`Album artists ${finished} / ${matchGroups.length} · files ${filesDone} / ${toMatch.length} · found ${found} · ${api.requests} requests (${api.perSecond().toFixed(1)}/s)` +
					(filesDone ? ` · about ${duration(eta)} left` : ""),
			);
		};
		const worker = async () => {
			while (next < matchGroups.length && !api.stopped) {
				const g = matchGroups[next++];
				try {
					const { results: rs, stats } = await matchGroup(g.name, g.tracks);
					results.push(...rs);
					found += rs.filter((r) => r.chosen).length;
					groupStats.push({ name: g.name, files: g.tracks.length, ...stats });
					if (!stats.artistId) noArtist++;
				} catch (err) {
					if (err instanceof StopError || api.stopped) break;
					const message = (err as Error).message;
					logLine(`${g.name}: ${message}`);
					trace.warn(`Group ${g.name} failed`, err);
					groupStats.push({ name: g.name, files: g.tracks.length, pages: 0, complete: false, error: message });
					results.push(...g.tracks.map((track: LocalTrack) => ({ track, candidates: 0, error: message })));
				}
				finished++;
				filesDone += g.tracks.length;
				progress();
			}
		};
		await Promise.all(Array.from({ length: api.parallel }, worker));
		if (noArtist) logLine(`${noArtist} album artists not found on TIDAL by name or ISRC: their files went through text search (see the summary)`);

		// 2c. Albums across groups (compilations), then an album search for the ones still unknown
		if (!api.stopped) {
			setPhase("Albums");
			setDetail("Compilations and albums not found yet…");
			try {
				const n = await completeAlbums(results);
				if (n) logLine(`${n} more local albums found by an album search`);
			} catch (err) {
				if (!(err instanceof StopError)) logLine(`Album search stopped: ${(err as Error).message}`);
			}
		}
		const stopped = api.stopped;
		found = results.filter((r) => r.chosen).length;

		// 3. Result files
		setPhase("Writing the result files");
		const rows = results.map((r) => ({ r, d: decide(r) }));
		const albumsBy: Record<string, number> = {};
		for (const r of results) if (r.album) albumsBy[r.album.via] = (albumsBy[r.album.via] ?? 0) + 1;
		const toWrite = rows.filter(({ d }) => d.write).length;
		const bySource: Record<string, number> = {};
		for (const r of results) if (r.source) bySource[r.source] = (bySource[r.source] ?? 0) + 1;
		Object.assign(summary, {
			stopped,
			processedFiles: results.length,
			found,
			notFound: results.filter((r) => !r.chosen && !r.error).length,
			errors: results.filter((r) => r.error && !r.chosen).length,
			toWrite,
			bySource,
			filesWithAlbumBy: albumsBy,
			filesWithoutAlbum: results.filter((r) => r.chosen && !r.album && r.track.album.trim()).length,
			requests: api.requests,
			failedRequests: api.failures,
			rateLimited: api.rateLimited,
			requestsPerSecond: Number(api.perSecond().toFixed(2)),
			durationSec: Math.round((performance.now() - started) / 1000),
			mp3tagFormatString: MP3TAG_FORMAT,
			albumArtistDetails: groupStats,
		});
		const imp = importFile(rows);
		if (imp.skipped.length) {
			summary.skippedPaths = imp.skipped;
			logLine(`${imp.skipped.length} files left out of the import file: their path contains "|" or a line break`);
		}
		const importPath = await write(`mp3tag-import-${name}.txt`, imp.text, true);
		const reportPath = await write(`report-${name}.csv`, reportFile(rows), true);
		await write(`summary-${name}.json`, JSON.stringify(summary, null, 1), false);
		await write(`mp3tag-format-string.txt`, MP3TAG_FORMAT, false);
		setProgress(1);
		logLine(`Mp3tag import file (${toWrite - imp.skipped.length} files to update): ${importPath}`);
		logLine(`Report: ${reportPath}`);
		setPhase(
			stopped ? "Stopped (partial results written)" : "Done",
			`${found} / ${results.length} files found on TIDAL, ${toWrite} to write · ${api.requests} requests in ${duration((performance.now() - started) / 1000)}`,
		);
	} catch (err) {
		if (err instanceof StopError) setPhase("Stopped", "No result file was written");
		else {
			trace.err("Run failed", err);
			logLine(`Failed: ${(err as Error)?.message ?? err}`);
			setPhase("Failed", (err as Error)?.message ?? String(err));
		}
	} finally {
		setRunning(false);
	}
};
