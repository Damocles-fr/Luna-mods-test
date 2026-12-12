import { ReactiveStore } from "@luna/core";

export type Kind = "albums" | "artists";

export type AlbumSortBy = "added" | "title" | "artist" | "released" | "popularity" | "length" | "tracks" | "quality" | "label" | "random";
export type ArtistSortBy = "added" | "name" | "popularity" | "albums" | "latest" | "random";
export type Sort<T extends string> = { by: T; desc: boolean };

export const storage = await ReactiveStore.getPluginStorage("FastCollection", {
	/** Collection > Albums opens the plugin's list instead of TIDAL's grid */
	albumsList: true,
	/** Collection > Artists opens the plugin's list instead of TIDAL's grid */
	artistsList: true,
	/** Covers and artist pictures in the rows */
	images: true,
	/** TIDAL's grid pages get the list's margins and places, so switching views keeps everything in place */
	compactGrid: true,
	albumSort: { by: "added", desc: true } as Sort<AlbumSortBy>,
	artistSort: { by: "added", desc: true } as Sort<ArtistSortBy>,
	/** Sidebar's Collection links in the order Artists, Albums, Tracks, Playlists, Save for Later, Videos, Mixes & Radio */
	collectionOrder: false,
	/** Hides the sidebar's Videos link */
	hideVideos: false,
	/** Hides the sidebar's Mixes & Radio link */
	hideMixes: false,
	/** All, ALBUM, EP or SINGLE */
	albumType: "all",
});

// Values read from the plugin's storage are proxies: storing them (or objects holding them) back makes saving fail.
// Always store new plain values.
export const setAlbumSort = (by: AlbumSortBy, desc: boolean) => (storage.albumSort = { by: String(by) as AlbumSortBy, desc: Boolean(desc) });
export const setArtistSort = (by: ArtistSortBy, desc: boolean) => (storage.artistSort = { by: String(by) as ArtistSortBy, desc: Boolean(desc) });

export const listMode = (kind: Kind) => (kind === "albums" ? storage.albumsList : storage.artistsList);
export const setListMode = (kind: Kind, on: boolean) => {
	if (kind === "albums") storage.albumsList = on;
	else storage.artistsList = on;
};
