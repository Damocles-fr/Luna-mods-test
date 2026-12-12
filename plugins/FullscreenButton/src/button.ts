import { observe, StyleTag } from "@luna/lib";

import { onFullscreenChange, toggle } from "./fullscreen";
import { storage } from "./storage";
import { unloads } from "./unloads";

/** TIDAL's play queue button, in the row of buttons on the right of the player bar */
export const ANCHOR = '[data-test="play-queue-button"]';
export const BUTTON_CLASS = "damocles-fullscreen-button";

// Material Design icons "fullscreen" and "fullscreen_exit" (Apache 2.0)
const ENTER_ICON = "M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z";
const EXIT_ICON = "M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z";

new StyleTag(
	"FullscreenButton",
	unloads,
	`.${BUTTON_CLASS} { display: inline-flex; align-items: center; justify-content: center; }
.${BUTTON_CLASS} svg { width: 24px; height: 24px; flex: none; }
.${BUTTON_CLASS} svg path { fill: currentColor; }`,
);

const button = document.createElement("button");
button.type = "button";
button.addEventListener("click", (event) => {
	event.stopPropagation();
	toggle();
});

const render = (fullscreen: boolean) => {
	const label = fullscreen ? "Exit fullscreen" : "Fullscreen";
	const keys = [storage.f11 ? "F11" : "", fullscreen && storage.escape ? "Esc" : ""].filter(Boolean).join(" or ");
	button.title = keys ? `${label} (${keys})` : label;
	button.setAttribute("aria-label", label);
	button.setAttribute("aria-pressed", String(fullscreen));
	button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${fullscreen ? EXIT_ICON : ENTER_ICON}"/></svg>`;
};
onFullscreenChange(render);

/** Puts the button in the player bar, or takes it out when it's turned off */
export const placeButton = () => {
	if (!storage.showButton) return button.remove();
	const anchor = document.querySelector<HTMLElement>(ANCHOR);
	const row = anchor?.parentElement;
	if (!anchor || !row) return;
	// TIDAL's own classes, so the button looks like its neighbours whatever the theme
	button.className = [...anchor.classList, BUTTON_CLASS].filter((name) => !/active/i.test(name)).join(" ");
	if (storage.position === "beforeQueue") {
		if (button.nextElementSibling !== anchor) row.insertBefore(button, anchor);
	} else if (button.parentElement !== row || row.lastElementChild !== button) row.append(button);
};

// TIDAL draws the player bar again now and then, with a new queue button each time
observe(unloads, ANCHOR, placeButton);
unloads.add(() => button.remove());
