import { albumArtist, albumScore, artistTopAlbum } from "./data";
import { MARK, renderMeter, type Top } from "./meter";
import { currentPage } from "./page";
import { storage } from "./storage";

// Album cards: artist pages (Albums, EPs & Singles, Appears on), view-all grids, collection and home cards.
// Same anchors as TidalTags' album quality tags.
export const CARD = 'div[data-test^="album-card-"], article[data-test="grid-item-album"]';
const CARD_ID = /^album-card-(\d+)$/;

export const cardAlbumId = (card: Element) => card.getAttribute("data-test-element-id") ?? card.getAttribute("data-test")?.match(CARD_ID)?.[1];

/** The line under the album title ("2024 • Album", or the year in the collection grid) */
export const metaLine = (card: Element) =>
	card.querySelector(".meta") ?? card.querySelector('a[href*="/album/"]')?.closest("div")?.nextElementSibling ?? undefined;

export const removeAlbumMeters = () => document.querySelectorAll(`[${MARK}="card"]`).forEach((element) => element.remove());

const albumTop = (albumId: string, pageArtist: string | undefined): Top | undefined => {
	if (storage.scale !== "relative") return undefined;
	// On an artist's page, the artist's most popular album fills the meter, also for the albums they only appear on
	const artistId = pageArtist ?? albumArtist(albumId);
	if (!artistId) return undefined;
	const score = artistTopAlbum(artistId);
	return score === undefined ? undefined : { score, label: "the artist's most popular album" };
};

/** Puts (or updates) a meter on the album cards of the page */
export const updateCards = () => {
	const { artistId } = currentPage();
	const wanted = storage.albumCards === "everywhere" || (storage.albumCards === "artist" && location.pathname.includes("/artist/"));
	if (!wanted) return removeAlbumMeters();

	for (const card of document.querySelectorAll(CARD)) {
		const albumId = cardAlbumId(card);
		const line = metaLine(card);
		let meter = card.querySelector<HTMLElement>(`[${MARK}="card"]`);
		if (!albumId || !line) {
			meter?.remove();
			continue;
		}
		if (!meter || meter.parentElement !== line) {
			meter?.remove();
			meter = document.createElement("span");
			meter.setAttribute(MARK, "card");
			line.appendChild(meter);
		}
		if (meter.dataset.pmAlbum !== albumId) meter.dataset.pmAlbum = albumId;
		renderMeter(meter, albumScore(albumId), albumTop(albumId, artistId), "Album");
	}
};
