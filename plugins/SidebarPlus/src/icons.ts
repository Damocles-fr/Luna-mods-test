// 24x24 outline icons drawn with currentColor like TIDAL's own. fill="none" on every shape: TIDAL's icon class sets a fill on the svg.
const svg = (body: string) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
	// Clock with a turning-back arrow
	history: svg(`<path fill="none" d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path fill="none" d="M3 3.5V8h4.5"/><path fill="none" d="M12 7.5V12l3 2"/>`),
	// Play button in a circle with a small clock hand
	recent: svg(`<circle fill="none" cx="12" cy="12" r="8.5"/><path fill="none" d="M10 8.5v7l5.5-3.5z"/>`),
	// Bar chart
	chart: svg(`<path fill="none" d="M5 20V12"/><path fill="none" d="M10 20V5"/><path fill="none" d="M15 20v-9"/><path fill="none" d="M20 20V8"/>`),
	// Bookmark
	link: svg(`<path fill="none" d="M7 3.5h10a1 1 0 0 1 1 1V20.5l-6-4-6 4V4.5a1 1 0 0 1 1-1z"/>`),
} as const;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
