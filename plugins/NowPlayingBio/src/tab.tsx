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
/** Room above and below the biography and its scrollbar */
const PANEL_TOP = 24;
const PANEL_BOTTOM = 64;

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
	watchArea();
	setPressed(button, true);
	const creditsButton = credits();
	if (creditsButton) setPressed(creditsButton, false);
};

const showPanel = (panel: HTMLElement) => {
	panel.style.removeProperty("display");
	panel.removeAttribute(HIDDEN_ATTR);
};

/** Takes Bio away: the Credits panel shows again (TIDAL may then replace it with another one) */
const close = (reason: string) => {
	if (!tabState.active) return;
	tabState.active = false;
	unwatchArea();
	root?.unmount();
	host?.remove();
	root = host = tabState.host = undefined;
	if (hiddenPanel) showPanel(hiddenPanel);
	hiddenPanel = undefined;
	setPressed(button, false);
	// Credits is what TIDAL shows underneath: its tab looks pressed again
	const creditsButton = credits();
	if (creditsButton && activeView() === "credits") setPressed(creditsButton, true);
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
		if (activeView() !== "credits") return void logEvent(`open: TIDAL's panel is ${JSON.stringify(activeView())}, not Credits`);

		learnPressed();
		tabState.active = true;
		storage.bioOpen = true;
		host = tabState.host = document.createElement("div");
		host.className = PANEL_CLASS;
		// The margins are on the panel itself, so the scrollbar stops where the text does
		host.style.cssText = `height:100%;width:100%;min-height:0;box-sizing:border-box;padding:${PANEL_TOP}px 0 ${PANEL_BOTTOM}px;`;
		coverPanel(panel);
		root = createRoot(host);
		root.render(<BioPanel />);
		logEvent(`opened: ${reason}`);
	} finally {
		opening = false;
	}
};

button.addEventListener("click", () => {
	// Pressed but not showing (another panel took over unseen): show it
	const hidden = tabState.active ? notShowing() : undefined;
	if (hidden) close(hidden);
	if (!tabState.active) return void open("Bio clicked");
	storage.bioOpen = false;
	close("Bio clicked again");
	credits()?.click(); // closes the borrowed panel, as a second click on a TIDAL tab does
});

const TIDAL_TABS = `[data-test^="toggle-"]:not([data-test="${BIO_TEST}"])`;

// A click on one of TIDAL's tabs: you chose another panel, so Now Playing won't come back on Bio.
// Credits clicked while Bio covers it: Credits is already open underneath, so show it instead of letting TIDAL close it.
const onTabClick = (event: MouseEvent) => {
	if (!event.isTrusted) return;
	const tab = (event.target as Element | null)?.closest?.(TIDAL_TABS);
	if (!tab) return;
	storage.bioOpen = false;
	if (!tabState.active || !tab.matches(CREDITS)) return;
	event.stopPropagation();
	event.preventDefault();
	close("Credits clicked");
	setPressed(tab, true);
};
document.addEventListener("click", onTabClick, true);
unloads.add(() => document.removeEventListener("click", onTabClick, true));

// TIDAL (or a lyrics plugin) shows another panel by itself: Bio steps aside, and still comes back next time if it was left on.
// TIDAL's own state says which panel Now Playing shows, whatever changed it.
const activeView = () => (redux.store.getState() as { settings?: { nowPlayingActiveView?: unknown } }).settings?.nowPlayingActiveView;
export const viewState = { view: activeView() };
unloads.add(
	redux.store.subscribe(() => {
		const view = activeView();
		if (view === viewState.view) return;
		viewState.view = view;
		logEvent(`TIDAL's panel: ${JSON.stringify(view)}`);
		if (tabState.active && view !== "credits") close(`TIDAL's panel became ${JSON.stringify(view)}`);
	}),
);

const OTHER_PANELS = `[data-test="now-playing-lyrics"], [data-test^="now-playing-"][data-test*="similar"]`;
const visible = (element: Element) => {
	const { width, height } = element.getBoundingClientRect();
	return width > 0 && height > 0;
};

/** Why Bio is pressed but can't be seen, if it can't */
export const notShowing = () => {
	if (!host?.isConnected) return "Bio left the page";
	const view = activeView();
	if (view !== "credits") return `TIDAL's panel is ${JSON.stringify(view)}`;
	const other = [...document.querySelectorAll(OTHER_PANELS)].find((panel) => !host?.contains(panel) && visible(panel));
	if (other) return `${other.getAttribute("data-test")} shows instead`;
	if (!visible(host)) return "Bio has no room";
	return undefined;
};

// A lyrics plugin may take over seconds after Now Playing opens, without TIDAL's state changing.
// While Bio is pressed, watch only Now Playing's panel area: a panel added there, or Bio's column changing, triggers a check.
// No timer: nothing runs while nothing changes there, and nothing at all while Bio isn't pressed.
let areaObserver: MutationObserver | undefined;
let checkPending = false;
let recheck: ReturnType<typeof setTimeout> | undefined;
const check = () => {
	if (checkPending) return;
	checkPending = true;
	requestAnimationFrame(() => {
		checkPending = false;
		// Bio out of the page (Now Playing redrawn for a new track, or closed): sync() puts it back or releases it
		if (!tabState.active || !host?.isConnected || !notShowing()) return;
		// Once more a moment later, so a panel still sliding in isn't taken for a missing one
		clearTimeout(recheck);
		recheck = setTimeout(() => {
			const reason = tabState.active && host?.isConnected ? notShowing() : undefined;
			if (reason) close(reason);
		}, 500);
	});
};
let watched: Element | undefined;
const watchArea = () => {
	const column = host?.parentElement?.parentElement; // TIDAL's panel wrapper around the Credits panel
	const area = column?.parentElement; // where TIDAL puts its panels
	if (!column || !area) return;
	check();
	if (watched === column && areaObserver) return;
	areaObserver?.disconnect();
	watched = column;
	areaObserver = new MutationObserver(check);
	areaObserver.observe(area, { childList: true, subtree: true });
	areaObserver.observe(column, { attributes: true, attributeFilter: ["class", "style"] });
};
const unwatchArea = () => {
	areaObserver?.disconnect();
	areaObserver = watched = undefined;
	clearTimeout(recheck);
};
unloads.add(unwatchArea);

/** Bio is pressed only while it covers a Credits panel that is in the page */
const sync = (why: string) => {
	const panel = creditsPanel();
	if (tabState.active) {
		if (panel) return coverPanel(panel);
		// Now Playing closed, or opened on another panel (a lyrics plugin may pick Lyrics on its own)
		return close(why);
	}
	// Only when TIDAL really shows Credits: a lyrics plugin that picked Lyrics wins, and Bio stays released
	if (panel && activeView() === "credits" && storage.rememberBio && storage.bioOpen) open("Now Playing reopened on Bio");
};
const syncSoon = (why: string) => safeTimeout(unloads, () => sync(why), 100);

/** Puts Bio just before Credits whenever TIDAL draws its tabs */
const placeButton = () => {
	const creditsButton = credits();
	if (!creditsButton?.parentElement) return;
	if (button.nextElementSibling !== creditsButton) {
		learnPressed();
		// The look of a tab that isn't pressed, whatever the theme
		button.className = [...creditsButton.classList].filter((name) => !tabState.pressedClasses.includes(name)).join(" ");
		label.className = creditsButton.firstElementChild?.className ?? "";
		setPressed(button, false);
		creditsButton.before(button);
		logEvent("button placed");
	}
	syncSoon("Now Playing shows another panel");
};

observe<HTMLElement>(unloads, CREDITS, placeButton);
// Any Now Playing panel drawn (Credits, Lyrics, artwork…)
observe<HTMLElement>(unloads, `[data-test^="now-playing-"]`, () => syncSoon("Now Playing shows another panel"));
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
