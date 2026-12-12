import { albumArtist, albumScore, artistTopAlbum } from "./data";
import { MARK, renderMeter, type Top } from "./meter";
import { currentPage } from "./page";
import { storage } from "./storage";

// Album cards: artist pages (Albums, EPs & Singles, Appears on), view-all grids, home rows, collection grid, and
// Sidebar Plus' Artist Discography. Same anchors as TidalTags' album quality tags.
export const CARD = '[data-test^="album-card-"], article[data-test="grid-item-album"]';
const CARD_ID = /^album-card-(\d+)$/;
const FAST_COLLECTION = ".fc-page, .fc-row";
const TEXT_MARK = `${MARK}-text`;

export const cardAlbumId = (card: Element) => card.getAttribute("data-test-element-id") ?? card.getAttribute("data-test")?.match(CARD_ID)?.[1];

/** The album's title under its cover: its link (not the cover's), or Sidebar Plus' title */
const cardTitle = (card: Element) =>
	card.querySelector(".sp-disc-title") ??
	[...card.querySelectorAll('a[href*="/album/"]')].find((link) => !link.querySelector("img, picture") && link.textContent?.trim()) ??
	undefined;

/**
 * The line of the album's title under its cover. The meter goes on its right, facing the title, so a long artist name
 * on the line below keeps its whole width.
 */
export const cardTitleLine = (card: Element) => {
	const title = cardTitle(card);
	if (!title) return undefined;
	const titleBox = title.closest("div") && card.contains(title.closest("div")) && title.closest("div") !== card ? title.closest("div")! : title;
	// The block holding the title and subtitle lines (not so far up that it holds the cover too)
	const block = titleBox.parentElement;
	const textBlock = block && block !== card && card.contains(block) && !block.querySelector("img, picture") ? block : titleBox;
	if (textBlock === title) return title;
	let line: Element = title;
	while (line.parentElement && line.parentElement !== textBlock) line = line.parentElement;
	return line.parentElement === textBlock ? line : textBlock;
};

export const removeAlbumMeters = () => {
	document.querySelectorAll(`[${MARK}="card"]`).forEach((element) => element.remove());
	document.querySelectorAll(`[${TEXT_MARK}]`).forEach((element) => element.removeAttribute(TEXT_MARK));
};

const albumTop = (albumId: string, pageArtist: string | undefined): Top | undefined => {
	if (storage.scale !== "relative") return undefined;
	// On an artist's page, the artist's most popular album fills the meter, also for the albums they only appear on
	const artistId = pageArtist ?? albumArtist(albumId);
	if (!artistId) return undefined;
	const score = artistTopAlbum(artistId);
	return score === undefined ? undefined : { score, label: "the artist's most popular album" };
};

const onArtistPage = () => location.pathname.includes("/artist/") || location.search.includes("SidebarPlusDiscography");

/** Puts (or updates) a meter on the album cards of the page */
export const updateCards = () => {
	const { artistId } = currentPage();
	const wanted = storage.albumCards === "everywhere" || (storage.albumCards === "artist" && onArtistPage());
	if (!wanted) return removeAlbumMeters();

	for (const card of document.querySelectorAll(CARD)) {
		// Fast Collection's list rows show popularity in a column of their own
		if (card.closest(FAST_COLLECTION)) continue;
		const albumId = cardAlbumId(card);
		const block = cardTitleLine(card);
		let meter = card.querySelector<HTMLElement>(`[${MARK}="card"]`);
		if (!albumId || !block) {
			meter?.remove();
			continue;
		}
		if (!meter || meter.parentElement !== block) {
			meter?.remove();
			meter = document.createElement("span");
			meter.setAttribute(MARK, "card");
			if (!block.hasAttribute(TEXT_MARK)) block.setAttribute(TEXT_MARK, "");
			block.appendChild(meter);
		}
		if (meter.dataset.pmAlbum !== albumId) meter.dataset.pmAlbum = albumId;
		renderMeter(meter, albumScore(albumId), albumTop(albumId, artistId), "Album");
	}
};
