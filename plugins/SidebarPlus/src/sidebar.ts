import { type LunaUnloads } from "@luna/core";
import { observe, redux, safeInterval, StyleTag } from "@luna/lib";

import { ICONS, type IconName } from "./icons";
import { currentPath, navigate, samePath } from "./navigation";
import { onSettingsChange, storage } from "./storage";

export type Entry = {
	key: string;
	label: string;
	icon: IconName;
	/** TIDAL page it opens, also used to highlight it */
	path?: string;
	onClick?: () => void;
	isActive?: () => boolean;
};

const ENTRY_ATTR = "data-sidebar-plus";
const HIDDEN_ATTR = "data-sidebar-plus-hidden";
const RENAMED_ATTR = "data-sidebar-plus-original";
// The whole sidebar scrolls as one block when its entries don't fit
const HOST_ATTR = "data-sidebar-plus-scroll";
const PATH_ATTR = "data-sidebar-plus-scroll-path";
const LIBRARY_ATTR = "data-sidebar-plus-scroll-library";
// Height the playlists list keeps, in pixels: below it, the whole sidebar scrolls
const LIBRARY_MIN_HEIGHT = 260;
const SCROLL_STYLE = `
[${HOST_ATTR}] { overflow-y: auto !important; overflow-x: hidden !important; }
[${HOST_ATTR}] > *, [${PATH_ATTR}] > * { flex-shrink: 0 !important; }
[${PATH_ATTR}] { min-height: min-content !important; }
[${LIBRARY_ATTR}] { min-height: ${LIBRARY_MIN_HEIGHT}px !important; }
`;
const HIDDEN_SCROLLBAR_STYLE = `
[${HOST_ATTR}] { scrollbar-width: none !important; }
[${HOST_ATTR}]::-webkit-scrollbar { display: none !important; }
`;
const SCROLL_ATTRS = [HOST_ATTR, PATH_ATTR, LIBRARY_ATTR];

// TIDAL's sidebar: the wrapper (2.4x), or its <aside id="sidebar">
const SIDEBARS = [`[data-test="main-layout-sidebar-wrapper"]`, `aside#sidebar`];
const SIDEBAR = SIDEBARS.join(", ");
// The playlists and folders list: user-named rows, never touched
const LIBRARY_LIST = `[data-test="sidebar-scrollable-nav"], nav[aria-label="Playlists"]`;
// Rows to copy the look from, best first. Plain top level rows, not the Collection button (it has an arrow and a flyout).
const TEMPLATES = [
	`a[data-test="sidebar-explore"]`,
	`a[data-test="sidebar-feed"]`,
	`a[data-test="sidebar-music"]`,
	`#sidebar-content > a[data-test^="sidebar-"]`,
	`a[data-test^="sidebar-"][class*="navigationItem"]`,
];

// What the plugin found, for the diagnostic report
export const sidebarState = {
	template: "none",
	container: "none",
	hidden: [] as string[],
	renamed: [] as string[],
	height: "not measured",
};

const describe = (element: Element) =>
	`<${element.tagName.toLowerCase()}${element.getAttribute("data-test") ? ` data-test="${element.getAttribute("data-test")}"` : ""}> "${(element.textContent ?? "").trim().slice(0, 40)}"`;

export const sidebarRoot = () => document.querySelector<HTMLElement>(SIDEBAR);

const findTemplate = (root: HTMLElement) => {
	for (const selector of TEMPLATES) {
		const row = [...root.querySelectorAll<HTMLElement>(selector)].find((element) => !element.hasAttribute(ENTRY_ATTR) && !element.hasAttribute(HIDDEN_ATTR));
		if (row) return row;
	}
	return undefined;
};

/** TIDAL's classes for a row without its state (selected, active, hover...) */
const baseClasses = (element: Element) =>
	[...element.classList].filter((name) => !/selected|active|isOver|focus|hover/i.test(name)).join(" ");

/** Signature of the template's look: when TIDAL changes it (sidebar narrowed, theme...), our rows are rebuilt */
const lookOf = (template: HTMLElement) =>
	[baseClasses(template), template.querySelector("svg")?.getAttribute("class"), template.querySelector("span")?.className].join("|");

const buildRow = (template: HTMLElement, entry: Entry) => {
	const row = <HTMLElement>template.cloneNode(true);
	for (const name of ["href", "aria-current", "aria-haspopup", "aria-expanded", "id"]) row.removeAttribute(name);
	row.className = baseClasses(template);
	row.setAttribute(ENTRY_ATTR, entry.key);
	row.dataset.test = `sidebar-plus-${entry.key}`;
	if (entry.path) row.setAttribute("href", entry.path);
	row.setAttribute("aria-label", entry.label);
	row.title = entry.label;
	row.style.cursor = "pointer";

	const icon = row.querySelector("svg");
	if (icon) {
		const wrapper = document.createElement("template");
		wrapper.innerHTML = ICONS[entry.icon];
		const newIcon = wrapper.content.firstElementChild!;
		newIcon.setAttribute("class", icon.getAttribute("class") ?? "");
		newIcon.setAttribute("aria-hidden", "true");
		icon.replaceWith(newIcon);
	}
	row.querySelector(`[class*="arrow"]`)?.remove();
	row.querySelector(`[data-test="feed-counter"], [class*="badge"]`)?.remove();
	const label = row.querySelector(`[class*="title"], [class*="label"]`) ?? row.querySelector("span");
	if (label) label.textContent = entry.label;

	row.addEventListener("click", (event) => {
		event.preventDefault();
		event.stopPropagation();
		if (entry.onClick) entry.onClick();
		else if (entry.path) navigate(entry.path);
	});
	return row;
};

/** TIDAL's hashed "selected" class of the sidebar's rows, learned from whichever row it highlights */
let selectedClass: string | undefined;
const learnSelectedClass = (root: HTMLElement) => {
	for (const element of root.querySelectorAll(`[class*="_selected_"]`)) {
		if (element.hasAttribute(ENTRY_ATTR)) continue;
		const name = [...element.classList].find((cls) => cls.startsWith("_selected_"));
		if (name) return (selectedClass = name);
	}
	return selectedClass;
};

/** A TIDAL row's page is (part of) the page shown */
const showsCurrentPage = (row: HTMLElement) => {
	const href = row.getAttribute("href");
	if (!href?.startsWith("/")) return false;
	const current = currentPath().toLowerCase();
	return samePath(current, href) || (href.length > 1 && current.startsWith(href.toLowerCase()));
};

const isEntryActive = (entry: Entry) => entry.isActive?.() ?? (entry.path !== undefined && samePath(currentPath(), entry.path));

export const startSidebar = (unloads: LunaUnloads, getEntries: () => Entry[]) => {
	const hideStyle = new StyleTag("SidebarPlus-hide", unloads);
	new StyleTag("SidebarPlus-scroll", unloads, SCROLL_STYLE);
	const scrollbarStyle = new StyleTag("SidebarPlus-scrollbar", unloads);
	const rows = new Map<string, { row: HTMLElement; signature: string }>();
	// TIDAL rows we took the highlight from while one of ours is the page shown
	const unhighlighted = new Set<HTMLElement>();

	const updateHideStyle = () => {
		const selectors = [`[${HIDDEN_ATTR}]`];
		if (storage.hidePurchases) selectors.push(`[data-test="sidebar-collection-purchases"]`, `[data-test="sidebar-purchases"]`);
		if (storage.hideStudio) selectors.push(`[data-test="sidebar-studio"]`, `[data-test="sidebar-collection-studio"]`);
		if (storage.hideExplore) selectors.push(`a[data-test="sidebar-explore"]`);
		hideStyle.css = `${selectors.join(", ")} { display: none !important; }`;
		scrollbarStyle.css = storage.hideScrollbar ? HIDDEN_SCROLLBAR_STYLE : "";
	};

	/** Hides Studio, Purchases and Explore, also when TIDAL names them differently than expected: by their words */
	const hideAndRename = (root: HTMLElement) => {
		const hidden: string[] = [];
		const renamed: string[] = [];
		const wantHidden = (text: string) =>
			(storage.hideStudio && /^studio$/i.test(text)) ||
			(storage.hidePurchases && /^(purchases|achats)$/i.test(text)) ||
			(storage.hideExplore && /^(explore|explorer)$/i.test(text));

		for (const row of root.querySelectorAll<HTMLElement>(`a, button, [role="menuitem"], [role="link"]`)) {
			if (row.hasAttribute(ENTRY_ATTR) || row.closest(LIBRARY_LIST)) continue;
			const text = (row.textContent ?? "").trim();
			const test = row.getAttribute("data-test") ?? "";
			const hide =
				wantHidden(text) ||
				(storage.hideStudio && /studio/i.test(test)) ||
				(storage.hidePurchases && /purchase/i.test(test)) ||
				(storage.hideExplore && test === "sidebar-explore");
			if (hide) {
				row.setAttribute(HIDDEN_ATTR, "");
				hidden.push(describe(row));
			} else row.removeAttribute(HIDDEN_ATTR);
		}

		// "Profiles" (people and artists you follow) reads "Artists"
		for (const label of root.querySelectorAll<HTMLElement>(`span, div, p`)) {
			if (label.childElementCount !== 0 || label.closest(LIBRARY_LIST) || label.closest(`[${ENTRY_ATTR}]`)) continue;
			const original = label.getAttribute(RENAMED_ATTR);
			if (storage.renameProfiles) {
				const text = (label.textContent ?? "").trim();
				if (original === null && /^(profiles|profils)$/i.test(text)) {
					label.setAttribute(RENAMED_ATTR, text);
					label.textContent = "Artists";
					const row = label.closest<HTMLElement>("a, button");
					if (row?.getAttribute("aria-label")?.trim().toLowerCase() === text.toLowerCase()) row.setAttribute("aria-label", "Artists");
				}
				if (label.hasAttribute(RENAMED_ATTR)) renamed.push(`${label.getAttribute(RENAMED_ATTR)} → ${describe(label.closest("a, button") ?? label)}`);
			} else if (original !== null) {
				label.textContent = original;
				label.removeAttribute(RENAMED_ATTR);
			}
		}
		sidebarState.hidden = hidden;
		sidebarState.renamed = renamed;
	};

	const placeRows = (root: HTMLElement) => {
		const entries = getEntries();
		const wanted = new Set(entries.map((entry) => entry.key));
		for (const [key, { row }] of rows) {
			if (wanted.has(key) && row.isConnected) continue;
			row.remove();
			rows.delete(key);
		}
		if (entries.length === 0) return;

		const template = findTemplate(root);
		const container = template?.parentElement;
		sidebarState.template = template ? describe(template) : "none";
		sidebarState.container = container ? `<${container.tagName.toLowerCase()} id="${container.id}" class="${container.className}">` : "none";
		if (!template || !container) return;

		const signature = `${lookOf(template)}|${entries.map((entry) => `${entry.key}:${entry.label}:${entry.icon}:${entry.path}`).join(",")}`;
		// After TIDAL's last row, in the entries' order
		let anchor = [...container.children].filter((child) => !child.hasAttribute(ENTRY_ATTR)).at(-1) ?? null;
		for (const entry of entries) {
			let known = rows.get(entry.key);
			if (known === undefined || known.signature !== signature) {
				known?.row.remove();
				known = { row: buildRow(template, entry), signature };
				rows.set(entry.key, known);
			}
			if (known.row.parentElement !== container || known.row.previousElementSibling !== anchor) {
				if (anchor) anchor.after(known.row);
				else container.prepend(known.row);
			}
			anchor = known.row;
		}
	};

	/**
	 * Many entries push Collection and the playlists down: the whole sidebar then scrolls as one block, like a page,
	 * and the playlists list keeps a usable height (it still scrolls on its own when it's long).
	 */
	const scrollWhole = (root: HTMLElement) => {
		const host = root.querySelector<HTMLElement>("aside#sidebar") ?? root;
		const library = host.querySelector<HTMLElement>(LIBRARY_LIST);
		const wanted = new Set<Element>([host]);
		if (library) {
			wanted.add(library);
			for (let element = library.parentElement; element && element !== host; element = element.parentElement) wanted.add(element);
		}
		for (const attr of SCROLL_ATTRS)
			for (const element of document.querySelectorAll(`[${attr}]`)) if (!wanted.has(element)) element.removeAttribute(attr);
		host.setAttribute(HOST_ATTR, "");
		if (library) {
			library.setAttribute(LIBRARY_ATTR, "");
			for (let element = library.parentElement; element && element !== host; element = element.parentElement) element.setAttribute(PATH_ATTR, "");
		}
		sidebarState.height = `sidebar ${host.clientHeight}px showing ${host.scrollHeight}px (${host.scrollHeight > host.clientHeight + 1 ? "scrolls" : "fits"}), window ${window.innerHeight}px, playlists ${library ? `${library.offsetHeight}px` : "not found"}, ${library ? `${wanted.size - 2} blocks between` : ""}, scrollbar ${storage.hideScrollbar ? "hidden" : "shown"}`;
	};

	const highlight = (root: HTMLElement) => {
		const selected = learnSelectedClass(root);
		const entries = getEntries();
		const active = entries.find(isEntryActive);
		for (const entry of entries) {
			const row = rows.get(entry.key)?.row;
			if (!row) continue;
			const on = entry === active;
			if (on) row.setAttribute("aria-current", "page");
			else row.removeAttribute("aria-current");
			if (selected) row.classList.toggle(selected, on);
		}
		// Like TIDAL's rows: one highlighted at a time
		if (active && selected) {
			for (const row of root.querySelectorAll<HTMLElement>(`.${CSS.escape(selected)}`)) {
				if (row.hasAttribute(ENTRY_ATTR)) continue;
				row.classList.remove(selected);
				unhighlighted.add(row);
			}
		} else {
			// Only the row of the page now shown gets its highlight back: TIDAL has moved it if another page opened
			for (const row of unhighlighted) if (row.isConnected && selected && showsCurrentPage(row)) row.classList.add(selected);
			unhighlighted.clear();
		}
	};

	const sync = () => {
		const root = sidebarRoot();
		if (!root) return;
		hideAndRename(root);
		placeRows(root);
		highlight(root);
		scrollWhole(root);
	};

	// Many rows can be added at once: one sync per frame
	let queued = false;
	const queueSync = () => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			sync();
		});
	};

	updateHideStyle();
	sync();
	unloads.add(
		onSettingsChange(() => {
			updateHideStyle();
			sync();
		}),
	);
	observe(unloads, SIDEBARS.flatMap((sidebar) => [sidebar, `${sidebar} a`, `${sidebar} button`]).join(", "), queueSync);
	redux.intercept("router/NAVIGATED", unloads, queueSync);
	window.addEventListener("resize", queueSync);
	unloads.add(() => window.removeEventListener("resize", queueSync));
	// TIDAL redraws the sidebar now and then (narrowed, resized, signed in...)
	safeInterval(unloads, sync, 1_500);

	unloads.add(() => {
		for (const { row } of rows.values()) row.remove();
		rows.clear();
		for (const row of unhighlighted) if (row.isConnected && selectedClass && showsCurrentPage(row)) row.classList.add(selectedClass);
		for (const element of document.querySelectorAll(`[${HIDDEN_ATTR}]`)) element.removeAttribute(HIDDEN_ATTR);
		for (const attr of SCROLL_ATTRS) for (const element of document.querySelectorAll(`[${attr}]`)) element.removeAttribute(attr);
		for (const label of document.querySelectorAll<HTMLElement>(`[${RENAMED_ATTR}]`)) {
			label.textContent = label.getAttribute(RENAMED_ATTR);
			label.removeAttribute(RENAMED_ATTR);
		}
	});
};
