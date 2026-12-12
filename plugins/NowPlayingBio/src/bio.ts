import { redux, TidalApi } from "@luna/lib";

import { logEvent } from "./unloads";

type ArtistBio = { source?: string | null; lastUpdated?: string; text?: string | null };
type Artist = { id?: number | string; name?: string; picture?: string | null };

export type BioResult = { status: "ok"; source?: string; lastUpdated?: string; paragraphs: Piece[][] } | { status: "none" } | { status: "error"; message: string };

/** A piece of a paragraph: plain text, a line break, or a link to a TIDAL page */
export type Piece = { text: string } | { br: true } | { text: string; path: string };

/** What the last biography request gave, for the diagnostic report */
export const bioState = { last: "nothing loaded yet" };

const LINK = /\[wimpLink\s+(\w+)Id="([^"]+)"\s*\]([\s\S]*?)\[\/wimpLink\]/g;
const PAGES: Record<string, string> = { artist: "artist", album: "album", track: "track", video: "video", playlist: "playlist", mix: "mix" };

const decode = (html: string) => {
	const textArea = document.createElement("textarea");
	textArea.innerHTML = html;
	return textArea.value;
};

/** Plain text of a bit of TIDAL's biography markup: tags dropped, entities decoded */
const plain = (html: string) => decode(html.replace(/<[^>]*>/g, ""));

/** One paragraph's markup to pieces: TIDAL's [wimpLink artistId="…"]Name[/wimpLink] become links */
const toPieces = (markup: string): Piece[] => {
	const pieces: Piece[] = [];
	const pushText = (chunk: string) => {
		chunk.split(/<br\s*\/?>/i).forEach((line, index) => {
			if (index > 0) pieces.push({ br: true });
			const text = plain(line);
			if (text) pieces.push({ text });
		});
	};
	let last = 0;
	for (const match of markup.matchAll(LINK)) {
		pushText(markup.slice(last, match.index));
		const page = PAGES[match[1].toLowerCase()];
		const text = plain(match[3]);
		pieces.push(page ? { text, path: `/${page}/${match[2]}` } : { text });
		last = (match.index ?? 0) + match[0].length;
	}
	pushText(markup.slice(last));
	return pieces;
};

/** TIDAL's biography markup to paragraphs (two line breaks or more start a new one) */
export const parseBio = (markup: string): Piece[][] =>
	markup
		.replace(/\r\n?/g, "\n")
		.split(/(?:\s*<br\s*\/?>\s*){2,}|\n\s*\n/i)
		.map((paragraph) => toPieces(paragraph.trim().replace(/^(?:<br\s*\/?>\s*)+|(?:\s*<br\s*\/?>)+$/gi, "")))
		.filter((pieces) => pieces.some((piece) => "text" in piece && piece.text.trim()));

const bios = new Map<string, Promise<BioResult>>();

const loadBio = async (artistId: string): Promise<BioResult> => {
	// TIDAL keeps the biographies of the artist pages it opened
	const cached = (redux.store.getState() as { content?: { artistBios?: Record<string, ArtistBio> } }).content?.artistBios?.[artistId];
	let bio: ArtistBio | undefined = cached?.text ? cached : undefined;
	let from = "TIDAL's cache";
	if (!bio) {
		from = "TIDAL's API";
		try {
			bio = await TidalApi.fetch<ArtistBio>(`https://desktop.tidal.com/v1/artists/${artistId}/bio?${TidalApi.queryArgs()}`);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			bioState.last = `artist ${artistId}: error ${message}`;
			logEvent(bioState.last);
			bios.delete(artistId); // try again next time
			return { status: "error", message };
		}
	}
	if (!bio?.text?.trim()) {
		bioState.last = `artist ${artistId}: no biography (${from})`;
		logEvent(bioState.last);
		return { status: "none" };
	}
	const paragraphs = parseBio(bio.text);
	bioState.last = `artist ${artistId}: ${bio.text.length} characters, ${paragraphs.length} paragraphs, source ${bio.source ?? "?"} (${from})`;
	logEvent(bioState.last);
	return { status: "ok", source: bio.source ?? undefined, lastUpdated: bio.lastUpdated, paragraphs };
};

/** The artist's biography, loaded once per artist */
export const artistBio = (artistId: string) => {
	let bio = bios.get(artistId);
	if (!bio) bios.set(artistId, (bio = loadBio(artistId)));
	return bio;
};

/** The artist's picture, small enough for the panel's header */
export const artistPicture = async (artistId: string) => {
	const artist = await TidalApi.fetch<Artist>(`https://desktop.tidal.com/v1/artists/${artistId}?${TidalApi.queryArgs()}`).catch(() => undefined);
	if (!artist?.picture) return undefined;
	return `https://resources.tidal.com/images/${artist.picture.split("-").join("/")}/320x320.jpg`;
};
