import { ReactiveStore } from "@luna/core";

export type WriteMode = "normal" | "exact";

export const storage = await ReactiveStore.getPluginStorage("LibraryPopularity", {
	/** Library folders, one per line */
	folders: "",
	/** Where the result files go */
	outputFolder: "",
	/** normal: thresholds (empty or 0 always, recent ≥ 1 point, older ≥ 4 points). exact: every difference */
	writeMode: "normal" as WriteMode,
	/** Points needed to rewrite a track released in the last 18 months */
	recentThreshold: 1,
	/** Points needed to rewrite an older track */
	oldThreshold: 4,
	/** Requests sent to TIDAL at the same time */
	parallel: 3,
});

export const folderList = () =>
	storage.folders
		.split(/[\r\n;]+/)
		.map((f) => f.trim().replace(/^"|"$/g, ""))
		.filter((f) => f !== "");
