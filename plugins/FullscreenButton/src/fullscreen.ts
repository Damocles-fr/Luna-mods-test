import { observe, redux } from "@luna/lib";

import { storage } from "./storage";
import { trace, unloads } from "./unloads";

// The approach comes from Inrixia's NativeFullscreen plugin (https://github.com/Inrixia/luna-plugins):
// the HTML fullscreen of the whole page makes TIDAL's window cover the screen, Windows taskbar included,
// and TIDAL's top bar is hidden along with the room TIDAL keeps for it.
export const TOP_BAR = "div[class^='_bar']";
const TITLE_BAR_HEIGHT = "--os-title-bar-height";

/** What happened lately, for the diagnostic report */
export const events: string[] = [];
export const note = (text: string) => {
	events.push(`${new Date().toLocaleTimeString()} ${text}`);
	if (events.length > 40) events.shift();
};

export const isFullscreen = () => document.fullscreenElement !== null;

const listeners = new Set<(fullscreen: boolean) => void>();
/** Calls back on every change, and once right away */
export const onFullscreenChange = (listener: (fullscreen: boolean) => void) => {
	listeners.add(listener);
	listener(isFullscreen());
	return () => listeners.delete(listener);
};

let topBarHidden = false;
export const setTopBarHidden = (hidden: boolean) => {
	topBarHidden = hidden;
	const bar = document.querySelector<HTMLElement>(TOP_BAR);
	if (bar) bar.style.display = hidden ? "none" : "";
	// TIDAL keeps room for the bar through this variable (main content height, Now Playing offset), so it goes with the bar
	if (hidden) document.documentElement.style.setProperty(TITLE_BAR_HEIGHT, "0px");
	else document.documentElement.style.removeProperty(TITLE_BAR_HEIGHT);
};
// TIDAL may draw its bar again while in fullscreen: keep it hidden
observe<HTMLElement>(unloads, TOP_BAR, (bar) => {
	if (topBarHidden) bar.style.display = "none";
});

export const enter = async () => {
	if (isFullscreen()) return;
	try {
		await document.documentElement.requestFullscreen({ navigationUI: "hide" });
	} catch (err) {
		note(`fullscreen refused: ${err}`);
		trace.msg.err.withContext("Fullscreen Button: TIDAL refused to go fullscreen")(err);
	}
};

export const exit = async () => {
	if (!isFullscreen()) return;
	try {
		await document.exitFullscreen();
	} catch (err) {
		note(`exit refused: ${err}`);
		trace.err.withContext("exitFullscreen")(err);
	}
};

export const toggle = () => (isFullscreen() ? exit() : enter());

// Whatever starts or ends fullscreen (the button, F11, Esc, another plugin), the top bar and the button follow
const onChange = () => {
	const fullscreen = isFullscreen();
	note(
		fullscreen ? `fullscreen on (${screen.width}x${screen.height} screen, window ${window.innerWidth}x${window.innerHeight})` : "fullscreen off",
	);
	setTopBarHidden(fullscreen && storage.hideTopBar);
	for (const listener of listeners) listener(fullscreen);
};
document.addEventListener("fullscreenchange", onChange);
unloads.add(() => document.removeEventListener("fullscreenchange", onChange));

// When the window goes fullscreen, TIDAL would switch to its own fullscreen player view (as NativeFullscreen found):
// only let it when TIDAL's own fullscreen button asked for it
let tidalAsked = false;
redux.intercept("view/REQUEST_FULLSCREEN", unloads, () => {
	tidalAsked = true;
});
redux.intercept("view/FULLSCREEN_ALLOWED", unloads, () => {
	if (tidalAsked) return (tidalAsked = false);
	return true;
});
redux.intercept(
	[
		"view/REQUEST_FULLSCREEN",
		"view/EXIT_FULLSCREEN",
		"view/EXITED_FULLSCREEN",
		"view/FULLSCREEN_ALLOWED",
		"view/FULLSCREEN_DENIED",
		"view/ENTER_NATIVE_FULLSCREEN",
		"view/LEAVE_NATIVE_FULLSCREEN",
	],
	unloads,
	(_, type) => {
		note(`TIDAL action ${type}`);
	},
);

const isTyping = (target: EventTarget | null) =>
	target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const onKeyDown = (event: KeyboardEvent) => {
	// (defaultPrevented: another plugin, like NativeFullscreen, already took the key)
	if (event.repeat || event.defaultPrevented) return;
	if (event.key === "F11" && storage.f11) {
		event.preventDefault();
		toggle();
	} else if (event.key === "Escape" && storage.escape && isFullscreen() && !isTyping(event.target)) {
		exit();
	}
};
window.addEventListener("keydown", onKeyDown);
unloads.add(() => window.removeEventListener("keydown", onKeyDown));

unloads.add(() => {
	listeners.clear();
	setTopBarHidden(false);
	if (isFullscreen()) document.exitFullscreen().catch(() => {});
});
