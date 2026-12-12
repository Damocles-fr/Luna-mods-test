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

/**
 * The press decides, the release acts. TIDAL's rows and cards handle the press themselves (selection, drag, navigation),
 * which can keep the browser's auxclick from ever firing, so the press is taken before TIDAL sees it and the release adds.
 */
let pressed: Target | undefined;
// The browser's own events that follow a handled press (mousedown, mouseup, auxclick...) are swallowed for a moment too
let swallowUntil = 0;
const SWALLOW_MS = 1_000;

const isMiddle = (event: MouseEvent) => event.button === MIDDLE_BUTTON;

const stop = (event: MouseEvent) => {
	event.preventDefault();
	event.stopPropagation();
};

const onPointerDown = (event: PointerEvent) => {
	if (!isMiddle(event) || !(event.target instanceof Element)) return;
	const target = findTarget(event.target);
	if (storage.diagnostic) {
		copyToClipboard(diagnose(event.target, target)).then(() => Messager.Info("Middle Click Queue: diagnostic copied to the clipboard"));
	}
	pressed = target;
	if (target === undefined) return;
	swallowUntil = Date.now() + SWALLOW_MS;
	stop(event);
};

const onPointerUp = (event: PointerEvent) => {
	if (!isMiddle(event) || pressed === undefined) return;
	const target = pressed;
	pressed = undefined;
	swallowUntil = Date.now() + SWALLOW_MS;
	stop(event);
	addToQueue(target);
};

// Stops autoscroll, and cards and links opening their page
const swallowFollowUps = (event: MouseEvent) => {
	if (isMiddle(event) && Date.now() < swallowUntil) stop(event);
};

// Listening on window, the first stop of every event, so nothing in TIDAL or other plugins can stop it before us.
const FOLLOW_UP_EVENTS = ["mousedown", "mouseup", "auxclick", "click"] as const;
window.addEventListener("pointerdown", onPointerDown, true);
window.addEventListener("pointerup", onPointerUp, true);
for (const type of FOLLOW_UP_EVENTS) window.addEventListener(type, swallowFollowUps, true);
unloads.add(() => {
	window.removeEventListener("pointerdown", onPointerDown, true);
	window.removeEventListener("pointerup", onPointerUp, true);
	for (const type of FOLLOW_UP_EVENTS) window.removeEventListener(type, swallowFollowUps, true);
});
