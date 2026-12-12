import { Messager, Tracer, type LunaUnload } from "@luna/core";
import { Album, MediaItem, redux } from "@luna/lib";

import { diagnose } from "./diagnose";
import { findTarget, type Target } from "./find";
import { storage } from "./Settings";

export { Settings } from "./Settings";

export const { trace } = Tracer("[MiddleClickQueue]");
export const unloads = new Set<LunaUnload>();

const MIDDLE_BUTTON = 1;
// How long TIDAL gets to show its own "Added to queue" message before we show ours
const TIDAL_MESSAGE_WAIT_MS = 800;
const ALBUM_LOAD_TIMEOUT_MS = 5_000;

const queueUids = () => new Set((redux.store.getState().playQueue?.elements ?? []).map((element: { uid: unknown }) => String(element.uid)));

const waitForTidalMessage = () =>
	new Promise<boolean>((resolve) => {
		let shown = false;
		const stop = redux.intercept(
			["message/MESSAGE_INFO", "message/MESSAGE_WARN", "message/MESSAGE_ERROR", "message/MEDIA_NOT_PLAYABLE"],
			unloads,
			() => {
				shown = true;
			},
		);
		setTimeout(() => {
			stop();
			resolve(shown);
		}, TIDAL_MESSAGE_WAIT_MS);
	});

// TIDAL only queues tracks it has loaded
const loadTrack = async (id: redux.ItemId): Promise<redux.ItemId[]> => {
	if (redux.store.getState().content?.mediaItems?.[String(id)] === undefined) await MediaItem.fromId(id);
	return [id];
};

const loadAlbumTracks = async (albumId: redux.ItemId): Promise<redux.ItemId[]> => {
	try {
		// The way TIDAL loads an album's tracks itself, which also gets them ready to queue
		const { mediaItems } = await redux.interceptActionResp(
			() => redux.actions["content/LOAD_ALL_ALBUM_MEDIA_ITEMS"]({ albumId }),
			unloads,
			["content/LOAD_ALL_ALBUM_MEDIA_ITEMS_SUCCESS"],
			["content/LOAD_ALL_ALBUM_MEDIA_ITEMS_FAIL"],
			{ timeoutMs: ALBUM_LOAD_TIMEOUT_MS },
		);
		return mediaItems.map((mediaItem) => mediaItem.item.id);
	} catch (err) {
		trace.warn("TIDAL didn't load the album's tracks, loading them one by one", err);
		const album = await Album.fromId(albumId);
		const ids: redux.ItemId[] = [];
		for (const { item } of (await album?.tMediaItems()) ?? []) ids.push(...(await loadTrack(item.id)));
		return ids;
	}
};

const addToQueue = async (target: Target) => {
	try {
		const mediaItemIds = target.kind === "album" ? await loadAlbumTracks(target.id) : await loadTrack(target.id);
		if (mediaItemIds.length === 0) return Messager.Warn("Nothing to add to the queue");

		const before = queueUids();
		const tidalMessage = waitForTidalMessage();
		redux.actions["playQueue/ADD_MEDIA_ITEMS_TO_QUEUE"]({
			mediaItemIds,
			position: storage.position,
			sourceContext: target.context as any,
		});

		const tidalShowedMessage = await tidalMessage;
		const added = [...queueUids()].some((uid) => !before.has(uid));
		if (tidalShowedMessage) return;
		if (!added) Messager.Warn(target.kind === "album" ? "This album couldn't be added to the queue" : "This track couldn't be added to the queue");
		else if (storage.notify) Messager.Info(target.kind === "album" ? `Added ${mediaItemIds.length} tracks to queue` : "Added to queue");
	} catch (err) {
		trace.err.withContext(`adding ${target.kind} ${target.id} to the queue`)(err);
	}
};

const copyToClipboard = async (text: string) => {
	try {
		await navigator.clipboard.writeText(text);
	} catch {
		const textArea = document.createElement("textarea");
		textArea.value = text;
		document.body.append(textArea);
		textArea.select();
		document.execCommand("copy");
		textArea.remove();
	}
};

const middleClickTarget = (event: MouseEvent) => {
	if (event.button !== MIDDLE_BUTTON || !(event.target instanceof Element)) return undefined;
	return findTarget(event.target);
};

// On a track or album, TIDAL must not see the middle button: no autoscroll, and cards and links don't open their page
const swallow = (event: MouseEvent) => {
	if (middleClickTarget(event) === undefined) return;
	event.preventDefault();
	event.stopPropagation();
};

const onAuxClick = (event: MouseEvent) => {
	if (event.button !== MIDDLE_BUTTON || !(event.target instanceof Element)) return;
	const target = findTarget(event.target);
	if (storage.diagnostic) {
		copyToClipboard(diagnose(event.target, target)).then(() => Messager.Info("Middle Click Queue: diagnostic copied to the clipboard"));
	}
	if (target === undefined) return;
	event.preventDefault();
	event.stopPropagation();
	addToQueue(target);
};

const SWALLOWED_EVENTS = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"] as const;
for (const type of SWALLOWED_EVENTS) document.addEventListener(type, swallow, true);
document.addEventListener("auxclick", onAuxClick, true);
unloads.add(() => {
	for (const type of SWALLOWED_EVENTS) document.removeEventListener(type, swallow, true);
	document.removeEventListener("auxclick", onAuxClick, true);
});
