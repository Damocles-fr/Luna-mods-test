import type { LocalTrack } from "./library";
import type { TrackResult } from "./match";
import { setDetail, setProgress } from "./status";
import { albumsById, api, artistsById, StopError, tracksById, type TidalAlbum, type TidalArtist, type TidalTrack } from "./tidal";

const isId = (v: string | undefined): v is string => !!v && /^\d+$/.test(v);

/** Is this file refreshed by its TIDAL_TRACKID in a quick run? Not when it has no value yet (or 0), and not for recent tracks:
 * new versions of a recent song still appear on TIDAL, so they get the complete matching */
export const quickEligible = (t: LocalTrack, thisYear = new Date().getFullYear()) => {
	const pop = Number(t.old.TIDAL_POPULARITY_WW);
	const recent = t.year !== undefined && t.year >= thisYear - 1;
	return isId(t.old.TIDAL_TRACKID) && Number.isFinite(pop) && pop > 0 && !recent;
};

/**
 * Quick run: the files that already have a TIDAL_TRACKID get the current values of that track, of their
 * TIDAL_ALBUMID and of their TIDAL_ARTISTID, 20 per request (about 2,300 requests for 39,000 files).
 * Returns these results, and the files that need the complete matching (no id yet, recent, or id gone from TIDAL).
 */
export const refreshKnown = async (tracks: LocalTrack[]) => {
	const quick = tracks.filter((t) => quickEligible(t));
	const full = tracks.filter((t) => !quickEligible(t));
	const ids = [...new Set(quick.map((t) => t.old.TIDAL_TRACKID))];
	const found = new Map<string, TidalTrack>();
	const step = 400;
	let artists = new Map<string, TidalArtist>();
	let albums = new Map<string, TidalAlbum>();
	// Stop: what was refreshed so far is kept (files whose album or artist wasn't read keep their values)
	try {
		for (let i = 0; i < ids.length; i += step) {
			if (api.stopped) throw new StopError();
			setDetail(`Known TIDAL ids: ${i} / ${ids.length} · ${api.requests} requests (${api.perSecond().toFixed(1)}/s)`);
			setProgress(ids.length ? (0.8 * i) / ids.length : 0);
			for (const t of (await tracksById(ids.slice(i, i + step), "")).tracks) found.set(t.id, t);
		}
		setDetail("Known albums and artists…");
		setProgress(0.85);
		artists = await artistsById([...new Set(quick.map((t) => t.old.TIDAL_ARTISTID).filter(isId))]);
		setProgress(0.92);
		albums = await albumsById([...new Set(quick.map((t) => t.old.TIDAL_ALBUMID).filter(isId))]);
		setProgress(1);
	} catch (err) {
		if (!(err instanceof StopError)) throw err;
	}

	const results: TrackResult[] = [];
	let gone = 0;
	for (const t of quick) {
		const chosen = found.get(t.old.TIDAL_TRACKID);
		if (api.stopped && !chosen) continue;
		if (!chosen || chosen.pop === null) {
			full.push(t);
			gone++;
			continue;
		}
		const a = albums.get(t.old.TIDAL_ALBUMID);
		results.push({
			track: t,
			chosen,
			source: "refresh",
			candidates: 1,
			artist: artists.get(t.old.TIDAL_ARTISTID),
			album: a ? { id: a.id, title: a.title, pop: a.pop, type: a.type, via: "refresh" } : undefined,
		});
	}
	return { results, full, gone };
};
