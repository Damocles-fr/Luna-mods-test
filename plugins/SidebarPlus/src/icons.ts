// 24x24 outline icons drawn with currentColor like TIDAL's own. fill="none" on every shape: TIDAL's icon class sets a fill on the svg.
const svg = (body: string) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
	// Clock with a turning-back arrow
	history: svg(`<path fill="none" d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path fill="none" d="M3 3.5V8h4.5"/><path fill="none" d="M12 7.5V12l3 2"/>`),
	// Play button in a circle
	recent: svg(`<circle fill="none" cx="12" cy="12" r="8.5"/><path fill="none" d="M10 8.5v7l5.5-3.5z"/>`),
	// Bar chart
	chart: svg(`<path fill="none" d="M5 20V12"/><path fill="none" d="M10 20V5"/><path fill="none" d="M15 20v-9"/><path fill="none" d="M20 20V8"/>`),
	// Two people
	artists: svg(
		`<circle fill="none" cx="9" cy="8" r="3.5"/><path fill="none" d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path fill="none" d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4"/><path fill="none" d="M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>`,
	),
	// One person
	artist: svg(`<circle fill="none" cx="12" cy="8" r="4"/><path fill="none" d="M4.5 20.5c.8-4 3.8-6.5 7.5-6.5s6.7 2.5 7.5 6.5"/>`),
	// Star
	star: svg(`<path fill="none" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>`),
	// Record
	album: svg(`<circle fill="none" cx="12" cy="12" r="8.5"/><circle fill="none" cx="12" cy="12" r="2.5"/><path fill="none" d="M12 6a6 6 0 0 0-6 6"/>`),
	// Radio waves around a dot
	radio: svg(
		`<circle fill="none" cx="12" cy="12" r="1.8"/><path fill="none" d="M8.5 8.5a5 5 0 0 0 0 7"/><path fill="none" d="M15.5 8.5a5 5 0 0 1 0 7"/><path fill="none" d="M5.6 5.6a9 9 0 0 0 0 12.8"/><path fill="none" d="M18.4 5.6a9 9 0 0 1 0 12.8"/>`,
	),
	// Two crossing arrows (shuffle), for mixes
	mix: svg(`<path fill="none" d="M3.5 7h3.5c4.5 0 5.5 10 10 10h3.5"/><path fill="none" d="M3.5 17h3.5c1.8 0 3-1.6 4-3.5"/><path fill="none" d="M13 10.5c1-1.9 2.2-3.5 4-3.5h3.5"/><path fill="none" d="M18 4.5l2.5 2.5-2.5 2.5"/><path fill="none" d="M18 14.5l2.5 2.5-2.5 2.5"/>`),
	// List with a note
	playlist: svg(`<path fill="none" d="M4 6h11"/><path fill="none" d="M4 11h11"/><path fill="none" d="M4 16h6"/><circle fill="none" cx="16.5" cy="17.5" r="2"/><path fill="none" d="M18.5 17.5V9.5l2.5 1"/>`),
	// Music note
	note: svg(`<circle fill="none" cx="7.5" cy="17.5" r="2.5"/><circle fill="none" cx="17.5" cy="15.5" r="2.5"/><path fill="none" d="M10 17.5V6l10-2v11.5"/>`),
	// Sparkles, for suggestions
	sparkle: svg(`<path fill="none" d="M10 3.5l1.6 4.9 4.9 1.6-4.9 1.6L10 16.5l-1.6-4.9L3.5 10l4.9-1.6z"/><path fill="none" d="M18 14l.8 2.2 2.2.8-2.2.8L18 20l-.8-2.2-2.2-.8 2.2-.8z"/>`),
	// Video frame with a play triangle
	video: svg(`<rect fill="none" x="3" y="5.5" width="18" height="13" rx="2"/><path fill="none" d="M10 9.5v5l4.5-2.5z"/>`),
	// Bookmark
	link: svg(`<path fill="none" d="M7 3.5h10a1 1 0 0 1 1 1V20.5l-6-4-6 4V4.5a1 1 0 0 1 1-1z"/>`),
} as const;

export type IconName = keyof typeof ICONS;

/** An icon that fits a page, from its address and title */
export const iconFor = (path: string, label: string): IconName => {
	const text = `${path} ${label}`.toLowerCase();
	if (/history|most.?listened/.test(text)) return "chart";
	if (/radio|station/.test(text)) return "radio";
	if (/video/.test(text)) return "video";
	if (/artist/.test(text)) return /favou?rite|related|fans|similar|artists/.test(text) ? "artists" : "artist";
	if (/album/.test(text)) return "album";
	if (/playlist/.test(text)) return "playlist";
	if (/mix/.test(text)) return "mix";
	if (/track|song|listened.?to/.test(text)) return "note";
	if (/suggest|recommend|for.?you|enjoy|love|new/.test(text)) return "sparkle";
	if (/recent|continue/.test(text)) return "recent";
	return "link";
};
