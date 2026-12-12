import { removeAlbumMeters, updateCards } from "./albums";
import { noteForReport } from "./diagnose";
import { removeTrackMeters, updateRows } from "./tracks";
import { logEvent, trace, unloads } from "./unloads";

// All the work is done at most once per frame, however many rows TIDAL adds, recycles or scrolls in that frame
let frame: number | undefined;
export const refresh = () => {
	if (frame !== undefined) return;
	frame = requestAnimationFrame(() => {
		frame = undefined;
		try {
			updateRows();
			updateCards();
			noteForReport();
		} catch (err) {
			logEvent(`update failed: ${(err as Error).message}`);
			trace.err("Update failed", err);
		}
	});
};
unloads.add(() => frame !== undefined && cancelAnimationFrame(frame));

/** Settings changed: start over */
export const redraw = () => {
	removeTrackMeters();
	removeAlbumMeters();
	refresh();
};
