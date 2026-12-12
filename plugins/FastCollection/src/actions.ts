import { Messager } from "@luna/core";
import { redux } from "@luna/lib";

import { unloads } from "./unloads";

/** Opens a TIDAL page, as TIDAL's own links do */
export const navigate = (path: string) => {
	const url = new URL(path, location.origin);
	redux.actions["router/PUSH"]({ pathname: url.pathname, search: url.search.replace(/^\?/, ""), replace: false });
};

/** TIDAL's image of an album cover or artist picture */
export const imageUrl = (id: string | undefined, size: number) =>
	id ? `https://resources.tidal.com/images/${id.replace(/-/g, "/")}/${size}x${size}.jpg` : undefined;

const LOAD_TIMEOUT_MS = 8_000;

/** The album's tracks, loaded the way TIDAL does before it plays an album */
const albumTrackIds = async (albumId: number) => {
	const { mediaItems } = await redux.interceptActionResp(
		() => redux.actions["content/LOAD_ALL_ALBUM_MEDIA_ITEMS"]({ albumId }),
		unloads,
		["content/LOAD_ALL_ALBUM_MEDIA_ITEMS_SUCCESS"],
		["content/LOAD_ALL_ALBUM_MEDIA_ITEMS_FAIL"],
		{ timeoutMs: LOAD_TIMEOUT_MS },
	);
	return mediaItems.map((mediaItem) => mediaItem.item.id);
};

/** Plays the album from its first track, in place of the queue */
export const playAlbum = async (albumId: number) => {
	try {
		const ids = await albumTrackIds(albumId);
		if (ids.length === 0) return Messager.Warn("Fast Collection: this album has no playable track");
		redux.actions["playQueue/ADD_NOW"]({
			context: { type: "ALBUM", id: String(albumId) },
			mediaItemIds: ids,
			fromIndex: 0,
			overwritePlayQueue: true,
		} as any);
	} catch (err) {
		Messager.Warn(`Fast Collection: couldn't play this album (${(err as Error).message})`);
	}
};

/** TIDAL's own menu of an album or artist (add to playlist, share, remove from favorites…) */
export const openMenu = async (kind: "album" | "artist", id: number, position: [number, number]) => {
	const content = (redux.store.getState() as any).content;
	try {
		// TIDAL's menu reads the album or artist from its store: load it first when TIDAL hasn't yet
		if (kind === "album" && !content?.albums?.[id])
			await redux.interceptActionResp(
				() => redux.actions["content/LOAD_ALBUM"]({ albumId: id }),
				unloads,
				["content/LOAD_ALBUM_SUCCESS"],
				undefined,
				{
					timeoutMs: LOAD_TIMEOUT_MS,
				},
			);
		if (kind === "artist" && !content?.artists?.[id])
			await redux.interceptActionResp(
				() => redux.actions["content/LOAD_ARTIST"]({ artistId: id }),
				unloads,
				["content/LOAD_ARTIST_SUCCESS"],
				["content/LOAD_ARTIST_FAIL"],
				{ timeoutMs: LOAD_TIMEOUT_MS },
			);
		redux.actions["contextMenu/OPEN"]({ type: kind === "album" ? "ALBUM" : "ARTIST", id, position } as any);
	} catch (err) {
		Messager.Warn(`Fast Collection: couldn't open TIDAL's menu (${(err as Error).message})`);
	}
};
