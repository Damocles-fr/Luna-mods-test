import { observe, StyleTag } from "@luna/lib";

import { deviceName, isBusy, onChange, player, state, SYSTEM_DEFAULT, target, toggle } from "./output";
import { storage } from "./storage";
import { unloads } from "./unloads";

/** TIDAL's Sound output button, left of the volume */
export const NATIVE = '[data-test="select-device"]';
export const BUTTON_CLASS = "damocles-exclusive-output-switch";

new StyleTag(
	"ExclusiveOutputSwitch",
	unloads,
	`.${BUTTON_CLASS} { display: inline-flex; align-items: center; justify-content: center; }
.${BUTTON_CLASS} svg { width: 24px; height: 24px; flex: none; }
.${BUTTON_CLASS}[aria-disabled="true"] { opacity: 0.4; }
.${BUTTON_CLASS}[aria-busy="true"] { opacity: 0.6; cursor: progress; }`,
);
// "Replace" placement: TIDAL's button stays in the page (its menu still opens from ours, with a right-click) but takes no room
const replaceStyle = new StyleTag("ExclusiveOutputSwitch-replace", unloads);
const REPLACE_CSS = `${NATIVE} { visibility: hidden !important; width: 0 !important; min-width: 0 !important; padding: 0 !important; margin: 0 !important; border: 0 !important; overflow: hidden !important; }`;

// A speaker: outlined in shared mode, filled in exclusive mode, struck out when the output is missing
const BODY = `x="5" y="2" width="14" height="20" rx="2.5"`;
const OFF_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect ${BODY}/><circle cx="12" cy="6.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="14.5" r="3.8"/></svg>`;
const ON_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><mask id="${BUTTON_CLASS}-mask"><rect width="24" height="24" fill="#fff"/><circle cx="12" cy="6.5" r="1.4" fill="#000"/><circle cx="12" cy="14.5" r="3.8" fill="none" stroke="#000" stroke-width="1.8"/></mask></defs><rect ${BODY} fill="currentColor" mask="url(#${BUTTON_CLASS}-mask)"/></svg>`;
const MISSING_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect ${BODY}/><circle cx="12" cy="14.5" r="3.8"/><path d="M3 3l18 18" stroke-linecap="round"/></svg>`;

const button = document.createElement("button");
button.type = "button";
button.addEventListener("click", (event) => {
	event.stopPropagation();
	toggle();
});
// Right-click: TIDAL's own Sound output menu
button.addEventListener("contextmenu", (event) => {
	event.preventDefault();
	event.stopPropagation();
	document.querySelector<HTMLElement>(NATIVE)?.click();
});

/** TIDAL's class for a lit-up player bar button, once seen in the page (TIDAL lights its Sound output button in exclusive mode) */
let litClass: string | undefined;
const activeClass = () => {
	const row = document.querySelector(NATIVE)?.parentElement ?? document;
	for (const element of row.querySelectorAll('[class*="_activeButton_"]'))
		for (const name of element.classList) if (name.startsWith("_activeButton_")) return (litClass = name);
	return litClass;
};

const backName = () => {
	if (storage.back === "systemDefault") return "System Default";
	if (storage.back === "shared" || storage.previousId === "" || storage.previousId === target()?.id) return "shared mode";
	return storage.previousId === SYSTEM_DEFAULT ? "System Default" : storage.previousName || deviceName(storage.previousId);
};

const render = () => {
	const native = document.querySelector(NATIVE);
	const now = state();
	const device = target();
	const classes = native ? [...native.classList].filter((name) => !/active/i.test(name)) : [];
	if (now === "on") {
		const lit = activeClass();
		if (lit) classes.push(lit);
	}
	button.className = [...classes, BUTTON_CLASS].join(" ");
	button.innerHTML = now === "on" ? ON_ICON : now === "missing" ? MISSING_ICON : OFF_ICON;
	button.setAttribute("aria-pressed", String(now === "on"));
	button.setAttribute("aria-disabled", String(now === "missing"));
	button.setAttribute("aria-busy", String(isBusy()));
	let title: string;
	if (isBusy()) title = "Switching…";
	else if (!device) title = "Exclusive Output Switch: no output to put in exclusive mode (unplugged or turned off?)";
	else if (now === "on") title = `${device.name}, exclusive mode\nClick: back to ${backName()}`;
	else {
		const p = player();
		const current = p.activeDeviceId === device.id ? `${device.name}, shared mode` : deviceName(p.activeDeviceId);
		title = `Now: ${current}\nClick: exclusive mode on ${device.name}`;
	}
	button.title = `${title}\nRight-click: TIDAL's Sound output menu`;
	button.setAttribute("aria-label", device ? `Exclusive mode on ${device.name}` : "Exclusive mode");
};

/** Puts the button next to TIDAL's Sound output button (or in its place), or takes it out when it's turned off */
export const placeButton = () => {
	replaceStyle.css = storage.showButton && storage.placement === "replace" ? REPLACE_CSS : "";
	if (!storage.showButton) return button.remove();
	const native = document.querySelector(NATIVE);
	if (!native) return;
	if (native.nextElementSibling !== button) native.after(button);
	render();
};

// TIDAL draws the player bar again now and then, with a new Sound output button each time
observe(unloads, NATIVE, placeButton);
onChange(() => {
	if (storage.showButton && !button.isConnected) placeButton();
	else render();
});
unloads.add(() => button.remove());
