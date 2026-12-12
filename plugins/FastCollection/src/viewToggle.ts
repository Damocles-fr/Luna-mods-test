import { topBarSpace } from "./pageLayout";

export type View = "list" | "grid";

const ICONS: Record<View, string> = {
	list: `<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
	grid: `<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
};
const LABELS: Record<View, string> = { list: "List", grid: "Grid" };
const TITLES: Record<View, string> = { list: "Fast Collection's list", grid: "TIDAL's grid" };

// Inline styles: themes restyle buttons and icons, the switch must look the same on both pages
const GROUP_STYLE =
	"display:inline-flex;align-items:center;gap:2px;margin:0;padding:2px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:transparent;box-sizing:border-box;height:34px;vertical-align:middle;flex:none;";
const BUTTON_STYLE =
	"display:inline-flex;align-items:center;gap:6px;margin:0;padding:0 12px;height:28px;border:0;border-radius:999px;font:inherit;font-size:13px;font-weight:600;line-height:1;color:inherit;cursor:pointer;box-shadow:none;min-width:0;width:auto;";
const ICON_STYLE = "display:block;position:static;margin:0;width:16px;height:16px;flex:none;";

/** The List / Grid switch, the same element on the plugin's page and on TIDAL's */
export const createViewToggle = (active: View, onPick: (view: View) => void) => {
	const group = document.createElement("div");
	group.className = "fc-view-toggle";
	group.setAttribute("role", "group");
	group.setAttribute("aria-label", "View");
	group.style.cssText = GROUP_STYLE;
	for (const view of ["list", "grid"] as View[]) {
		const button = document.createElement("button");
		const on = view === active;
		button.type = "button";
		button.className = on ? "fc-view fc-view-on" : "fc-view";
		button.title = on ? `${TITLES[view]} (shown)` : `Show ${TITLES[view]}`;
		button.setAttribute("aria-pressed", String(on));
		button.style.cssText = `${BUTTON_STYLE}background:${on ? "rgba(255,255,255,.16)" : "transparent"};opacity:${on ? 1 : 0.65};`;
		button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" style="${ICON_STYLE}">${ICONS[view]}</svg><span>${LABELS[view]}</span>`;
		button.onclick = (event) => {
			event.preventDefault();
			event.stopPropagation();
			if (!on) onPick(view);
		};
		group.append(button);
	}
	return group;
};

/** Where the switch sits on TIDAL's grid page, for the diagnostic report */
export const nativeToggleState = { line: "not shown yet" };

/** TIDAL's page title ("Albums", "Artists"): the first heading in its page */
const nativeTitle = () => {
	const main = document.querySelector<HTMLElement>("main#main, main");
	if (!main) return undefined;
	return [...main.querySelectorAll<HTMLElement>("h1, h2")].find(
		(heading) => heading.getBoundingClientRect().height > 0 && heading.textContent?.trim(),
	);
};

/** Right end of the heading's text (the heading itself can span the whole width) */
const textBox = (element: HTMLElement) => {
	const range = document.createRange();
	range.selectNodeContents(element);
	const box = range.getBoundingClientRect();
	return box.width > 0 ? box : element.getBoundingClientRect();
};

/** TIDAL's buttons on the title's line (sort order, menu): the switch goes after them */
const lineEnd = (title: HTMLElement, box: DOMRect, main: HTMLElement | null) => {
	let right = box.right;
	const middle = box.top + box.height / 2;
	for (const control of (main ?? document).querySelectorAll<HTMLElement>("button, a, [role=button], input, select")) {
		if (title.contains(control)) continue;
		const rect = control.getBoundingClientRect();
		if (rect.width === 0 || rect.top > middle || rect.bottom < middle || rect.left < box.right - 2 || rect.left > right + 120) continue;
		right = Math.max(right, rect.right);
	}
	return right;
};

/** Places the switch on the line of TIDAL's page title, after its buttons, following it when the page scrolls */
export const placeOnNative = (toggle: HTMLElement) => {
	const main = document.querySelector<HTMLElement>("main#main, main");
	const title = nativeTitle();
	const height = toggle.getBoundingClientRect().height || 34;
	// The switch lives outside TIDAL's page: give it the page's text color and font
	const reference = title ?? main;
	if (reference) {
		const style = getComputedStyle(reference);
		toggle.style.color = style.color;
		toggle.style.fontFamily = getComputedStyle(main ?? reference).fontFamily;
	}
	if (title) {
		const box = textBox(title);
		const right = lineEnd(title, box, main);
		const top = box.top + box.height / 2 - height / 2;
		const mainTop = main ? main.getBoundingClientRect().top + topBarSpace : 0;
		toggle.style.left = `${Math.round(right + 20)}px`;
		toggle.style.top = `${Math.round(top)}px`;
		toggle.style.right = "";
		toggle.style.visibility = top < mainTop - height / 2 ? "hidden" : "visible";
		nativeToggleState.line = `after TIDAL's title <${title.tagName.toLowerCase()} class="${String(title.className).slice(0, 50)}"> "${title.textContent?.trim().slice(0, 30)}" at ${Math.round(box.left)},${Math.round(box.top)} ${Math.round(box.width)}x${Math.round(box.height)} and its buttons (to ${Math.round(right)}px), font ${getComputedStyle(title).fontSize}; switch at ${toggle.style.left},${toggle.style.top} ${Math.round(toggle.getBoundingClientRect().width)}x${Math.round(height)}, color ${toggle.style.color}`;
		return;
	}
	// No title found: top right of the page, under TIDAL's top bar
	const box = main?.getBoundingClientRect();
	toggle.style.left = "";
	toggle.style.right = `${Math.round(box ? window.innerWidth - box.right + 40 : 40)}px`;
	toggle.style.top = `${Math.round((box?.top ?? 0) + topBarSpace + 8)}px`;
	toggle.style.visibility = "visible";
	nativeToggleState.line = "TIDAL's title not found, shown top right";
};
