import { ReactiveStore, type LunaUnloads } from "@luna/core";
import { MediaItem, PlayState, redux, safeInterval, safeTimeout } from "@luna/lib";

import { storage } from "./storage";

export type Played = {
	id: redux.ItemId;
	kind: "track" | "video";
	title: string;
	artists: { id?: redux.ItemId; name: string }[];
	album?: { id?: redux.ItemId; title?: string };
	/** TIDAL image uuid (album cover, or video picture) */
	image?: string;
	/** Seconds */
	duration?: number;
	/** When it started playing, ms since epoch */
	at: number;
};

// Kept apart from the settings so the settings aren't rewritten with the whole history at every track
const historyStore = ReactiveStore.getStore("@damocles-fr/sidebar-plus");
const HISTORY_KEY = "history";
const SAVE_DELAY_MS = 2_000;
const TICK_MS = 1_000;

/** Newest last */
let plays: Played[] = (await historyStore.get<Played[]>(HISTORY_KEY).catch(() => undefined)) ?? [];
/** When TIDAL started (the window, not the plugin: updating or reloading the plugin keeps the session) */
export const sessionStart = Math.round(performance.timeOrigin);

let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
	version++;
	for (const listener of listeners) listener();
};
export const history = {
	get plays(): readonly Played[] {
		return plays;
	},
	get version() {
		return version;
	},
	subscribe(listener: () => void) {
		listeners.add(listener);
		return () => void listeners.delete(listener);
	},
};

let saveTimer: (() => void) | undefined;
const save = (unloads: LunaUnloads) => {
	saveTimer?.();
	saveTimer = safeTimeout(unloads, () => historyStore.set(HISTORY_KEY, plays), SAVE_DELAY_MS);
};

/** Removes one play from the history */
export const removePlay = async (played: Played) => {
	const index = plays.findIndex((item) => item.at === played.at && item.id === played.id);
	if (index === -1) return;
	plays = [...plays.slice(0, index), ...plays.slice(index + 1)];
	await historyStore.set(HISTORY_KEY, plays);
	changed();
};

/** Clears this session's plays, or all of them */
export const clearHistory = async (scope: "session" | "all") => {
	plays = scope === "all" ? [] : plays.filter((played) => played.at < sessionStart);
	await historyStore.set(HISTORY_KEY, plays);
	changed();
};

export const imageUrl = (uuid: string | undefined, size = 160) =>
	uuid ? `https://resources.tidal.com/images/${uuid.split("-").join("/")}/${size}x${size}.jpg` : undefined;

const toPlayed = (item: MediaItem): Played => {
	const tidalItem = item.tidalItem as any;
	const artists: Played["artists"] = (tidalItem.artists ?? (tidalItem.artist ? [tidalItem.artist] : [])).map((artist: any) => ({
		id: artist?.id,
		name: String(artist?.name ?? ""),
	}));
	const title = tidalItem.version ? `${tidalItem.title} (${tidalItem.version})` : String(tidalItem.title ?? item.id);
	return {
		id: item.id,
		kind: item.contentType === "video" ? "video" : "track",
		title,
		artists,
		album: tidalItem.album ? { id: tidalItem.album.id, title: tidalItem.album.title } : undefined,
		image: tidalItem.album?.cover ?? tidalItem.imageId ?? undefined,
		duration: typeof tidalItem.duration === "number" ? tidalItem.duration : undefined,
		at: Date.now(),
	};
};

/**
 * A track counts once it has played a few seconds (`historyMinSeconds`, or half of a shorter track),
 * so skipped tracks and the paused track TIDAL restores at startup don't fill the history.
 * Checked every second from TIDAL's player state: its "track changed" event can be skipped when tracks change quickly.
 */
export const startHistory = (unloads: LunaUnloads) => {
	let current: { id: redux.ItemId; kind: Played["kind"]; startedAt: number; playedMs: number; counted: boolean; lastTime: number } | undefined;

	safeInterval(
		unloads,
		() => {
			const context = PlayState.playbackContext;
			const id = context?.actualProductId;
			if (id === undefined || id === null || id === "") return;
			const time = Number(PlayState.playTime) || 0;
			// Another track, or the same one started again (repeat, or played again from a list)
			const restarted = current !== undefined && current.counted && time + 5 < current.lastTime && time < 5;
			if (current === undefined || String(current.id) !== String(id) || restarted) {
				current = { id, kind: context?.actualVideoQuality ? "video" : "track", startedAt: Date.now() - time * 1_000, playedMs: 0, counted: false, lastTime: time };
			}
			current.lastTime = time;
			if (current.counted || !PlayState.playing) return;
			current.playedMs += TICK_MS;
			const duration = Number(context?.actualDuration) || Infinity;
			const neededMs = Math.min(storage.historyMinSeconds * 1_000, (duration * 1_000) / 2);
			if (current.playedMs < neededMs) return;
			current.counted = true;
			const { id: playedId, kind, startedAt } = current;
			MediaItem.fromId(playedId, kind)
				.then((item) => {
					if (item === undefined) return;
					plays.push({ ...toPlayed(item), at: startedAt });
					if (plays.length > storage.historyLimit) plays = plays.slice(-storage.historyLimit);
					changed();
					save(unloads);
				})
				.catch(() => {});
		},
		TICK_MS,
	);
	// Keep the last plays when TIDAL closes or the plugin reloads
	unloads.add(() => void historyStore.set(HISTORY_KEY, plays));
};

/** Plays the track now, keeping the rest of the queue */
export const playNow = async (played: Played) => {
	const item = await MediaItem.fromId(played.id, played.kind);
	item?.play();
};

const MAX_PLAY_ALL = 100;
/** Replaces the queue with these tracks (one of each, first ones first) */
export const playAll = async (list: readonly Played[]) => {
	const unique = new Map<string, Played>();
	for (const played of list) if (unique.size < MAX_PLAY_ALL && !unique.has(String(played.id))) unique.set(String(played.id), played);
	if (unique.size === 0) return;
	const ids = [...unique.values()].map((played) => played.id);
	// TIDAL only queues tracks it has loaded
	await Promise.all([...unique.values()].map((played) => MediaItem.fromId(played.id, played.kind).catch(() => undefined)));
	redux.actions["playQueue/ADD_NOW"]({
		context: { type: "UNKNOWN" },
		mediaItemIds: ids,
		fromIndex: 0,
		overwritePlayQueue: true,
	} as any);
};
