import { ReactiveStore } from "@luna/core";

export type WriteMode = "normal" | "exact";

export const storage = await ReactiveStore.getPluginStorage("PopularityTagsLocalLibrary", {
	/** Music folders (read only), full paths */
	folders: [] as string[],
	/** Where the result files go: never a music folder, inside one, or containing one */
	outputFolder: "",
	/** normal: thresholds (empty or 0 always, recent ≥ 1 point, older ≥ 4 points). exact: every difference */
	writeMode: "normal" as WriteMode,
	/** Points needed to rewrite a track from this year or last year */
	recentThreshold: 1,
	/** Points needed to rewrite an older track */
	oldThreshold: 4,
	/** Requests sent to TIDAL at the same time */
	parallel: 3,
});

/** Music folders as saved, as a plain array (the store's proxy cannot be sent to the native side). A damaged value gives an empty list */
export const folderList = (): string[] =>
	Array.isArray(storage.folders) ? Array.from(storage.folders, (f) => (typeof f === "string" ? f.trim() : "")).filter((f) => f !== "") : [];
