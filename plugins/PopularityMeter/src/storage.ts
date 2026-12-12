import { ReactiveStore } from "@luna/core";

export type Scale = "relative" | "tidal";
export type AlbumCards = "artist" | "everywhere" | "off";

export const storage = await ReactiveStore.getPluginStorage("PopularityMeter", {
	/** Popularity column in track lists */
	tracks: true,
	/** Where album cards get a meter */
	albumCards: "artist" as AlbumCards,
	/** relative: the most popular track of the album (or album of the artist) fills the meter. tidal: TIDAL's score out of 100 */
	scale: "relative" as Scale,
	/** Show the score next to the meter */
	showNumber: false,
});
