import { observe, redux } from "@luna/lib";

import { CARD, removeAlbumMeters } from "./albums";
import { setOnFetched } from "./data";
import { removeTrackMeters, ROW } from "./tracks";
import { unloads } from "./unloads";
import { refresh } from "./update";

export { Settings } from "./Settings";
export { errSignal, trace, unloads } from "./unloads";

setOnFetched(refresh);

// New rows and cards
observe(unloads, ROW, refresh);
observe(unloads, CARD, refresh);

// Virtualized lists reuse their rows and cards for other items while scrolling: only their ids change
const idObserver = new MutationObserver(refresh);
idObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-track-id", "data-test-element-id"] });
unloads.add(() => idObserver.disconnect());

// Rows without an id in the DOM are only noticed while scrolling
let lastScroll = 0;
const onScroll = () => {
	const now = performance.now();
	if (now - lastScroll < 150) return;
	lastScroll = now;
	refresh();
};
document.addEventListener("scroll", onScroll, { capture: true, passive: true });
unloads.add(() => document.removeEventListener("scroll", onScroll, { capture: true }));

// TIDAL loads tracks and albums into its store after the rows may already be on screen
let mediaItems: object | undefined;
let albums: object | undefined;
unloads.add(
	redux.store.subscribe(() => {
		const content = redux.store.getState().content;
		if (content.mediaItems === mediaItems && content.albums === albums) return;
		mediaItems = content.mediaItems;
		albums = content.albums;
		refresh();
	}),
);

unloads.add(removeTrackMeters);
unloads.add(removeAlbumMeters);

refresh();
