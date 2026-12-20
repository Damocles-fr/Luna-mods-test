import { writeOutputFile } from "./files.native";
import { groupTracks, scanLibrary, type LocalTrack } from "./library";
import { matchGroup, type GroupStats, type TrackResult } from "./match";
import { decide, importFile, MP3TAG_FORMAT, reportFile } from "./output";
import { logLine, setDetail, setPhase, setRunning, status } from "./status";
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

/** scan: read the tags only (nothing is sent to TIDAL). full: scan + TIDAL + result files */
export const run = async (mode: "scan" | "full") => {
	if (status.running) return;
	const folders = folderList();
	if (!folders.length) return logLine("Add at least one library folder first.");
	if (!storage.outputFolder.trim()) return logLine("Choose an output folder first.");
	const out = storage.outputFolder.trim();
	const name = stamp();
	status.log.length = 0;
	setRunning(true);
	api.reset(storage.parallel);
	const started = performance.now();
	try {
		// 1. Local files (read only)
		setPhase("Reading your files");
		const scan = await scanLibrary(folders);
		const groups = groupTracks(scan.tracks);
		const withIsrc = scan.tracks.filter((t) => t.isrcs.length).length;
		const compil = scan.tracks.filter((t) => !t.realAlbumArtist).length;
		const done = scan.tracks.filter((t) => t.old.TIDAL_POPULARITY_WW).length;
		logLine(
			`${scan.tracks.length} files read in ${duration((performance.now() - started) / 1000)}: ${groups.length} album artists, ${withIsrc} with ISRC, ${compil} in compilations, ${done} already have TIDAL_POPULARITY_WW`,
		);
		if (scan.unreadable.length) logLine(`${scan.unreadable.length} files could not be read (listed in the summary)`);
		if (scan.noTitle.length) logLine(`${scan.noTitle.length} files have no title or artist and are skipped (listed in the summary)`);

		const summary: Record<string, unknown> = {
			plugin: "LibraryPopularity",
			mode,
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
			summary.biggestAlbumArtists = groups
				.map((g) => ({ name: g.name, files: g.tracks.length }))
				.sort((a, b) => b.files - a.files)
				.slice(0, 50);
			const path = await writeOutputFile(out, `scan-${name}.json`, JSON.stringify(summary, null, 1), false);
			logLine(`Scan summary written: ${path}`);
			setPhase("Done (scan only)", `${scan.tracks.length} files, ${groups.length} album artists`);
			return;
		}

		// 2. TIDAL, a few album artists at a time
		setPhase("Asking TIDAL");
		const results: TrackResult[] = [];
		const groupStats: (GroupStats & { name: string; files: number; error?: string })[] = [];
		let next = 0;
		let finished = 0;
		let filesDone = 0;
		const tidalStart = performance.now();
		const progress = () => {
			const found = results.filter((r) => r.chosen).length;
			const elapsed = (performance.now() - tidalStart) / 1000;
			const eta = filesDone ? (elapsed / filesDone) * (scan.tracks.length - filesDone) : 0;
			setDetail(
				`Album artists ${finished} / ${groups.length} · files ${filesDone} / ${scan.tracks.length} · found ${found} · ${api.requests} requests (${api.perSecond().toFixed(1)}/s)` +
					(filesDone ? ` · about ${duration(eta)} left` : ""),
			);
		};
		const worker = async () => {
			while (next < groups.length && !api.stopped) {
				const g = groups[next++];
				try {
					const { results: rs, stats } = await matchGroup(g.name, g.tracks);
					results.push(...rs);
					groupStats.push({ name: g.name, files: g.tracks.length, ...stats });
					if (!stats.artistId) logLine(`${g.name}: artist not found on TIDAL, text search used`);
				} catch (err) {
					if (err instanceof StopError || api.stopped) {
						next--; // not done
						break;
					}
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
		const stopped = api.stopped;

		// 3. Result files
		setPhase("Writing the result files");
		const rows = results.map((r) => ({ r, d: decide(r) }));
		const toWrite = rows.filter(({ d }) => d.write).length;
		const found = results.filter((r) => r.chosen).length;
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
			requests: api.requests,
			failedRequests: api.failures,
			rateLimited: api.rateLimited,
			requestsPerSecond: Number(api.perSecond().toFixed(2)),
			durationSec: Math.round((performance.now() - started) / 1000),
			mp3tagFormatString: MP3TAG_FORMAT,
			albumArtistDetails: groupStats,
		});
		const importPath = await writeOutputFile(out, `mp3tag-import-${name}.txt`, importFile(rows), true);
		const reportPath = await writeOutputFile(out, `report-${name}.csv`, reportFile(rows), true);
		await writeOutputFile(out, `summary-${name}.json`, JSON.stringify(summary, null, 1), false);
		await writeOutputFile(out, `mp3tag-format-string.txt`, MP3TAG_FORMAT, false);
		logLine(`Mp3tag import file (${toWrite} files to update): ${importPath}`);
		logLine(`Report: ${reportPath}`);
		setPhase(
			stopped ? "Stopped (partial results written)" : "Done",
			`${found} / ${results.length} files found on TIDAL, ${toWrite} to write · ${api.requests} requests in ${duration((performance.now() - started) / 1000)}`,
		);
	} catch (err) {
		if (err instanceof StopError) setPhase("Stopped", "Nothing was written");
		else {
			trace.err("Run failed", err);
			setPhase("Failed", (err as Error).message);
		}
	} finally {
		setRunning(false);
	}
};
