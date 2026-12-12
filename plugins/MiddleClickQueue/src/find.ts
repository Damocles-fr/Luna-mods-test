import type { redux } from "@luna/lib";

export type Target = {
	kind: "track" | "album";
	id: redux.ItemId;
	context: { type: string; id?: string };
};

// How far up from the clicked element to look: far enough to leave the cell or image inside a row or card, not so far as to reach the page
export const MAX_ELEMENT_DEPTH = 15;
// Components between two DOM elements (wrappers, providers...) can be many
const MAX_COMPONENT_DEPTH = 40;

const isId = (value: unknown): value is redux.ItemId => typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value));

export const getReactFiber = (element: Element): any => {
	const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$") || name.startsWith("__reactInternalInstance$"));
	return key === undefined ? undefined : (element as any)[key];
};

const TRACK_TYPES = new Set(["track", "tracks", "video", "videos"]);
const ALBUM_TYPES = new Set(["album", "albums"]);
const typeOf = (value: any) => (typeof value?.type === "string" ? value.type.toLowerCase() : undefined);

// A track (or video): typed as one (TIDAL's store and v2 API), or with a track number or an album, which albums, playlists and artists don't have
const asTrackId = (value: any): redux.ItemId | undefined => {
	if (value === null || typeof value !== "object") return undefined;
	// TIDAL's store wraps items as { type, item }, its pages as { type: "TRACK", data }
	const wrapped = value.item ?? value.data;
	if (TRACK_TYPES.has(typeOf(value)!) && isId(wrapped?.id)) return wrapped.id;
	if (!isId(value.id)) return undefined;
	if (TRACK_TYPES.has(typeOf(value)!) || "trackNumber" in value || ("album" in value && "duration" in value)) return value.id;
	return undefined;
};

// An album: typed as one, or with a track count but no track number (playlists have one too, but a uuid as id)
const asAlbumId = (value: any): redux.ItemId | undefined => {
	if (value === null || typeof value !== "object") return undefined;
	const wrapped = value.item ?? value.data;
	if (ALBUM_TYPES.has(typeOf(value)!) && isId(wrapped?.id)) return wrapped.id;
	if (!isId(value.id)) return undefined;
	if (ALBUM_TYPES.has(typeOf(value)!) || ("numberOfTracks" in value && !("trackNumber" in value))) return value.id;
	return undefined;
};

const trackIdFromProps = (props: any): redux.ItemId | undefined =>
	asTrackId(props) ??
	asTrackId(props.track) ??
	asTrackId(props.mediaItem) ??
	asTrackId(props.mediaItem?.item) ??
	asTrackId(props.item) ??
	asTrackId(props.item?.item) ??
	asTrackId(props.item?.data) ??
	asTrackId(props.data) ??
	asTrackId(props.data?.track) ??
	asTrackId(props.data?.item) ??
	asTrackId(props.row?.original) ??
	asTrackId(props.entity) ??
	asTrackId(props.resource) ??
	(isId(props.trackId) ? props.trackId : undefined) ??
	(isId(props.mediaItemId) ? props.mediaItemId : undefined) ??
	(TRACK_TYPES.has(String(props.itemType ?? props.contentType ?? props.productType).toLowerCase()) && isId(props.itemId ?? props.productId)
		? (props.itemId ?? props.productId)
		: undefined);

const albumIdFromProps = (props: any): redux.ItemId | undefined =>
	asAlbumId(props) ??
	asAlbumId(props.album) ??
	asAlbumId(props.item) ??
	asAlbumId(props.item?.item) ??
	asAlbumId(props.data) ??
	asAlbumId(props.data?.item) ??
	asAlbumId(props.entity) ??
	asAlbumId(props.resource) ??
	(isId(props.albumId) && props.trackId === undefined ? props.albumId : undefined) ??
	(ALBUM_TYPES.has(String(props.itemType ?? props.contentType).toLowerCase()) && isId(props.itemId) ? props.itemId : undefined);

/** The React fibers that rendered `element` (its own fiber up to the next DOM element) */
export function* componentFibers(element: Element) {
	let fiber = getReactFiber(element);
	for (let depth = 0; fiber && depth < MAX_COMPONENT_DEPTH; depth++) {
		yield fiber;
		fiber = fiber.return;
		if (fiber && typeof fiber.type === "string") return; // Reached the parent DOM element
	}
}

function* componentProps(element: Element) {
	for (const fiber of componentFibers(element)) if (fiber.memoizedProps && typeof fiber.memoizedProps === "object") yield fiber.memoizedProps;
}

const idFromLink = (element: Element, kind: "track" | "album") => {
	const href = element instanceof HTMLAnchorElement ? element.getAttribute("href") : null;
	return href?.match(new RegExp(`/${kind}/(\\d+)`))?.[1];
};

// Where the list comes from (playlist, album...), passed on to TIDAL like its own "Add to queue" does
const findContext = (element: Element): Target["context"] => {
	for (let current: Element | null = element, depth = 0; current && depth < MAX_ELEMENT_DEPTH; current = current.parentElement, depth++) {
		for (const props of componentProps(current)) {
			if (typeof props.contextType === "string" && props.contextType !== "") {
				return props.contextId == null ? { type: props.contextType } : { type: props.contextType, id: String(props.contextId) };
			}
		}
	}
	return { type: "UNKNOWN" };
};

/**
 * The track or album under the click. A track wins over an album found around it, so a click on the album name or cover
 * inside a track row adds the track, and a click on an album card or cover (no track around it) adds the album.
 */
export const findTarget = (clicked: Element): Target | undefined => {
	let track: redux.ItemId | undefined;
	let album: redux.ItemId | undefined;
	for (let element: Element | null = clicked, depth = 0; element && depth < MAX_ELEMENT_DEPTH; element = element.parentElement, depth++) {
		const trackInDom = element.getAttribute("data-track-id") ?? idFromLink(element, "track");
		if (isId(trackInDom)) track = trackInDom;
		const albumInDom = idFromLink(element, "album");
		if (album === undefined && isId(albumInDom)) album = albumInDom;
		for (const props of componentProps(element)) {
			track ??= trackIdFromProps(props);
			album ??= albumIdFromProps(props);
		}
		if (track !== undefined) break;
	}
	if (track !== undefined) return { kind: "track", id: track, context: findContext(clicked) };
	if (album !== undefined)
		return {
			kind: "album",
			id: album,
			context: { type: "ALBUM", id: String(album) },
		};
	return undefined;
};
