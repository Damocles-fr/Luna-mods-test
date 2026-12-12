import { MediaItem } from "@luna/lib";

import { logEvent, unloads } from "./unloads";

export type PlayingArtist = { id: string; name: string; main: boolean };

type ArtistRef = { id?: number | string; name?: string; type?: string };

let current: PlayingArtist[] = [];
const listeners = new Set<(artists: PlayingArtist[]) => void>();

/** The artists of the track playing, main artists first */
export const playingArtists = () => current;

/** Called with the new artists whenever the track playing changes them */
export const onArtistsChange = (listener: (artists: PlayingArtist[]) => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

const artistsOf = (item: MediaItem | undefined): PlayingArtist[] => {
	const tidalItem = item?.tidalItem as { artists?: ArtistRef[]; artist?: ArtistRef } | undefined;
	const refs = tidalItem?.artists?.length ? tidalItem.artists : tidalItem?.artist ? [tidalItem.artist] : [];
	const seen = new Set<string>();
	const artists: PlayingArtist[] = [];
	for (const ref of refs) {
		if (ref.id === undefined || seen.has(String(ref.id))) continue;
		seen.add(String(ref.id));
		artists.push({ id: String(ref.id), name: ref.name ?? "Unknown artist", main: ref.type !== "FEATURED" });
	}
	return [...artists.filter((artist) => artist.main), ...artists.filter((artist) => !artist.main)];
};

const sameArtists = (a: PlayingArtist[], b: PlayingArtist[]) => a.length === b.length && a.every((artist, index) => artist.id === b[index].id);

const update = (item: MediaItem | undefined) => {
	const artists = artistsOf(item);
	if (sameArtists(artists, current)) return;
	current = artists;
	logEvent(`artists: ${artists.map((artist) => `${artist.name} (${artist.id})`).join(", ") || "none"}`);
	for (const listener of listeners) listener(artists);
};

/** Reads the track playing now (on load, and when Bio opens) */
export const refreshArtists = async () => update(await MediaItem.fromPlaybackContext().catch(() => undefined));

MediaItem.onMediaTransition(unloads, (item) => update(item));
refreshArtists();
