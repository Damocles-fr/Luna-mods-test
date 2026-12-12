import { observe, redux, safeTimeout, StyleTag } from "@luna/lib";
import React from "react";
import { createRoot, type Root } from "react-dom/client";

import { BioPanel } from "./BioPanel";
import { storage } from "./storage";
import { logEvent, unloads } from "./unloads";

// TIDAL's class names change with every TIDAL build: only data-test attributes and classes copied from the live buttons are used.
// Bio borrows the Credits panel: TIDAL opens it (and moves the artwork aside), Bio covers it with the biography.

export const CREDITS = `[data-test="toggle-credits"]`;
export const CREDITS_PANEL = `[data-test="now-playing-credits"]`;
export const BIO_TEST = "toggle-bio";
const PANEL_CLASS = "npb-panel";
const HIDDEN_ATTR = "data-npb-hidden";

const credits = () => document.querySelector<HTMLButtonElement>(CREDITS);
const creditsPanel = () => document.querySelector<HTMLElement>(CREDITS_PANEL);

/** What the tab is doing, for the diagnostic report */
export const tabState = { active: false, pressedClasses: [] as string[], host: undefined as HTMLElement | undefined };

/** TIDAL's "pressed" classes (_toggleButtonActive_…): from a pressed tab compared to another one, or from its stylesheets */
const learnPressed = () => {
	const tabs = [...document.querySelectorAll<HTMLElement>(`[data-test^="toggle-"]:not([data-test="${BIO_TEST}"])`)];
	const pressed = tabs.find((tab) => tab.getAttribute("aria-pressed") === "true");
	const plain = tabs.find((tab) => tab.getAttribute("aria-pressed") === "false");
	const extra = pressed && plain ? [...pressed.classList].filter((name) => !plain.classList.contains(name)) : [];
	if (extra.length > 0) return void (tabState.pressedClasses = extra);
	if (tabState.pressedClasses.length > 0) return;
	const named = tabs.flatMap((tab) => [...tab.classList]).find((name) => name.startsWith("_toggleButtonActive_"));
	if (named) return void (tabState.pressedClasses = [named]);
	for (const sheet of document.styleSheets) {
		try {
			const match = [...sheet.cssRules].map((rule) => rule.cssText.match(/\.(_toggleButtonActive_[\w-]+)/)).find(Boolean);
			if (match) return void (tabState.pressedClasses = [match[1]]);
		} catch {
			// stylesheet from another origin
		}
	}
};

const setPressed = (element: Element, pressed: boolean) => {
	if (pressed) element.classList.add(...tabState.pressedClasses);
	else element.classList.remove(...tabState.pressedClasses);
	element.setAttribute("aria-pressed", String(pressed));
};

const button = document.createElement("button");
button.type = "button";
button.dataset.test = BIO_TEST;
button.setAttribute("aria-pressed", "false");
button.title = "Artist biography";
const label = document.createElement("span");
label.textContent = "Bio";
button.append(label);

let root: Root | undefined;
let host: HTMLElement | undefined;
let hiddenPanel: HTMLElement | undefined;

/** Bio covers this Credits panel: ours goes right after it, in the same scroll area, so it gets TIDAL's room at every size */
const coverPanel = (panel: HTMLElement) => {
	if (!tabState.active || !host) return;
	if (hiddenPanel && hiddenPanel !== panel) showPanel(hiddenPanel);
	hiddenPanel = panel;
	panel.style.setProperty("display", "none", "important");
	panel.setAttribute(HIDDEN_ATTR, "");
	if (host.previousElementSibling !== panel) panel.after(host);
};

const showPanel = (panel: HTMLElement) => {
	panel.style.removeProperty("display");
	panel.removeAttribute(HIDDEN_ATTR);
};

/** Takes Bio away: the Credits panel shows again (TIDAL may then replace it with another one) */
const close = (reason: string) => {
	if (!tabState.active) return;
	tabState.active = false;
	root?.unmount();
	host?.remove();
	root = host = tabState.host = undefined;
	if (hiddenPanel) showPanel(hiddenPanel);
	hiddenPanel = undefined;
	setPressed(button, false);
	logEvent(`closed: ${reason}`);
};

let opening = false;
const open = async (reason: string) => {
	if (opening || tabState.active) return;
	opening = true;
	try {
		const creditsButton = credits();
		if (!creditsButton) return void logEvent("open: no Credits button");
		// Credits opens TIDAL's side panel; it may already be open
		if (!creditsPanel()) creditsButton.click();
		let panel = creditsPanel();
		for (let i = 0; i < 40 && !panel; i++) {
			await new Promise((resolve) => setTimeout(resolve, 25));
			panel = creditsPanel();
		}
		if (!panel) return void logEvent("open: the Credits panel didn't show");

		learnPressed();
		tabState.active = true;
		storage.bioOpen = true;
		host = tabState.host = document.createElement("div");
		host.className = PANEL_CLASS;
		host.style.cssText = "height:100%;width:100%;min-height:0;";
		coverPanel(panel);
		setPressed(creditsButton, false);
		setPressed(button, true);
		root = createRoot(host);
		root.render(<BioPanel />);
		logEvent(`opened: ${reason}`);
	} finally {
		opening = false;
	}
};

button.addEventListener("click", () => {
	if (!tabState.active) return void open("Bio clicked");
	storage.bioOpen = false;
	close("Bio clicked again");
	credits()?.click(); // closes the borrowed panel, as a second click on a TIDAL tab does
});

// Credits clicked while Bio covers it: Credits is already open underneath, so show it instead of letting TIDAL close it
const onTabClick = (event: MouseEvent) => {
	if (!tabState.active || !event.isTrusted) return;
	const tab = (event.target as Element | null)?.closest?.(CREDITS);
	if (!tab) return;
	event.stopPropagation();
	event.preventDefault();
	storage.bioOpen = false;
	close("Credits clicked");
	setPressed(tab, true);
};
document.addEventListener("click", onTabClick, true);
unloads.add(() => document.removeEventListener("click", onTabClick, true));

// Lyrics, Similar tracks, or the panel closed: TIDAL shows something else, Bio steps aside
// Not in Luna's action types yet
const SET_VIEW = "settings/SET_NOW_PLAYING_ACTIVE_VIEW" as unknown as "view/TOGGLE_VISIBILITY";
redux.intercept(SET_VIEW, unloads, (view: unknown) => {
	if (!tabState.active || view === "credits") return;
	storage.bioOpen = false;
	close(`TIDAL switched to ${JSON.stringify(view)}`);
});

/** Puts Bio just before Credits whenever TIDAL draws its tabs */
const placeButton = () => {
	const creditsButton = credits();
	if (!creditsButton?.parentElement) return;
	if (button.nextElementSibling === creditsButton) return;
	learnPressed();
	// The look of a tab that isn't pressed, whatever the theme
	button.className = [...creditsButton.classList].filter((name) => !tabState.pressedClasses.includes(name)).join(" ");
	label.className = creditsButton.firstElementChild?.className ?? "";
	creditsButton.before(button);
	if (tabState.active) {
		setPressed(button, true);
		setPressed(creditsButton, false);
	}
	logEvent("button placed");
	// Now Playing opened again on the Credits panel Bio covered last time
	if (!tabState.active && storage.rememberBio && storage.bioOpen && creditsPanel()) open("Now Playing reopened on Bio");
};

observe<HTMLElement>(unloads, CREDITS, placeButton);
observe<HTMLElement>(unloads, CREDITS_PANEL, (panel) => {
	if (tabState.active) return coverPanel(panel);
	// TIDAL draws the panel a moment after the tabs
	if (storage.rememberBio && storage.bioOpen) safeTimeout(unloads, () => open("Now Playing reopened on Bio"), 0);
});
placeButton();

new StyleTag(
	"NowPlayingBio",
	unloads,
	`
.${PANEL_CLASS} .npb-scroll { scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.25) transparent; }
.${PANEL_CLASS} .npb-link:hover { text-decoration: underline !important; }
.${PANEL_CLASS} .npb-chip {
	font: inherit; font-size: 13px; color: inherit; cursor: pointer;
	padding: 4px 12px; border-radius: 999px;
	background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.15);
}
.${PANEL_CLASS} .npb-chip:hover { background: rgba(255, 255, 255, 0.16); }
.${PANEL_CLASS} .npb-chip[aria-pressed="true"] { background: rgba(255, 255, 255, 0.9); color: #000; border-color: transparent; }
/* Radiant Lyrics' Hide UI hides TIDAL's tabs: Bio follows */
.radiant-lyrics-ui-hidden [data-test="${BIO_TEST}"] { opacity: 0 !important; transition: opacity 0.4s ease-in-out !important; }
.radiant-lyrics-ui-hidden [data-test="${BIO_TEST}"]:hover { opacity: 1 !important; }
`,
);

unloads.add(() => {
	close("plugin unloaded");
	button.remove();
});
