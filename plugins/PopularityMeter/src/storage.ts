import { ReactiveStore } from "@luna/core";

export type Scale = "tidal" | "relative";
export type AlbumCards = "artist" | "everywhere" | "off";

export const storage = await ReactiveStore.getPluginStorage("PopularityMeter", {
	/** Popularity column in track lists */
	tracks: true,
	/** Where album cards get a meter */
	albumCards: "artist" as AlbumCards,
	/** tidal: TIDAL's score out of 100. relative: the most popular track of the album (or album of the artist) fills the meter */
	scale: "tidal" as Scale,
	/** Show the score next to the meter */
	showNumber: false,
	/** Settings version, to apply new defaults once */
	version: 0,
});

// 0.2: TIDAL's score became the default scale
if (storage.version < 2) {
	storage.scale = "tidal";
	storage.version = 2;
}
