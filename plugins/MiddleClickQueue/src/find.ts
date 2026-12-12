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
const lower = (value: unknown) => (typeof value === "string" ? value.toLowerCase() : undefined);
// Typed by `type` (store, pages, v2 API) or `itemType` (drag and drop items: { id, itemType: "track", type: "MEDIA_ITEM_CELL" })
const isTyped = (value: any, types: Set<string>) => types.has(lower(value?.type)!) || types.has(lower(value?.itemType)!);

// TIDAL paths, with or without a slug: /album/123, /album/some-title/123, /album/123/track/456
const trackIdFromPath = (path: unknown) => (typeof path === "string" ? path.match(/\/track\/(?:[^/?#]+\/)?(\d+)/)?.[1] : undefined);
const albumIdFromPath = (path: unknown) =>
	typeof path === "string" && !path.includes("/track/") ? path.match(/\/album\/(?:[^/?#]+\/)?(\d+)/)?.[1] : undefined;

// A track (or video): typed as one (TIDAL's store and v2 API), or with a track number or an album, which albums, playlists and artists don't have
const asTrackId = (value: any): redux.ItemId | undefined => {
	if (value === null || typeof value !== "object") return undefined;
	// TIDAL's store wraps items as { type, item }, its pages as { type: "TRACK", data }
	const wrapped = value.item ?? value.data;
	if (isTyped(value, TRACK_TYPES) && isId(wrapped?.id)) return wrapped.id;
	if (!isId(value.id)) return undefined;
	if (isTyped(value, TRACK_TYPES) || "trackNumber" in value || ("album" in value && "duration" in value)) return value.id;
	return undefined;
};

// An album: typed as one, or with a track count or album type but no track number (playlists have a count too, but a uuid as id)
const asAlbumId = (value: any): redux.ItemId | undefined => {
	if (value === null || typeof value !== "object") return undefined;
	const wrapped = value.item ?? value.data;
	if (isTyped(value, ALBUM_TYPES) && isId(wrapped?.id)) return wrapped.id;
	if (!isId(value.id) || "trackNumber" in value) return undefined;
	if (isTyped(value, ALBUM_TYPES) || "numberOfTracks" in value || "albumType" in value) return value.id;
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
	asTrackId(props.dragItem) ??
	asTrackId(props.dragConfig?.item) ??
	trackIdFromPath(props.url) ??
	trackIdFromPath(props.href) ??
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
	asAlbumId(props.dragItem) ??
	asAlbumId(props.dragConfig?.item) ??
	albumIdFromPath(props.url) ??
	albumIdFromPath(props.href) ??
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

const href = (element: Element) => (element instanceof HTMLAnchorElement ? element.getAttribute("href") : null);
const trackIdInDom = (element: Element) => element.getAttribute("data-track-id") ?? trackIdFromPath(href(element));
const albumIdInDom = (element: Element) => albumIdFromPath(href(element)) ?? element.getAttribute("data-test")?.match(/^album-card-(\d+)$/)?.[1];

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
		const trackInDom = trackIdInDom(element);
		if (isId(trackInDom)) track = trackInDom;
		const albumInDom = albumIdInDom(element);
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
