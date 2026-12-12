import { StyleTag } from "@luna/lib";

import { storage } from "./storage";
import { unloads } from "./unloads";

/** Every element the plugin adds carries this attribute, so it can find (and remove) its own and nothing else */
export const MARK = "data-damocles-popularity";

/** Width of the Popularity column, the same on every page */
export const COLUMN_WIDTH = 106;

// The meter takes the text colour of where it sits (row, card), so it follows TIDAL's theme and theme plugins
new StyleTag(
	"damocles-popularity-meter",
	unloads,
	`
[${MARK}="cell"], [${MARK}="header"] {
	/* Same width on every page, as Fast Collection's Popularity column (92px and its 14px gap) */
	flex: 0 0 ${COLUMN_WIDTH}px !important;
	width: ${COLUMN_WIDTH}px !important;
	min-width: ${COLUMN_WIDTH}px !important;
	max-width: ${COLUMN_WIDTH}px !important;
	box-sizing: border-box !important;
	padding: 0 14px 0 4px !important;
	margin: 0 !important;
}
[${MARK}="cell"] {
	display: flex !important;
	align-items: center;
	justify-content: flex-start;
	overflow: hidden;
}
/* In lists built as tables (an artist's top tracks), the cell is a table cell */
td[${MARK}="cell"], th[${MARK}="header"] {
	display: table-cell !important;
	vertical-align: middle !important;
}
[${MARK}="header"] {
	cursor: default !important;
	white-space: nowrap !important;
	overflow: visible !important;
	text-overflow: clip !important;
}
[${MARK}="header"] * {
	overflow: visible !important;
	text-overflow: clip !important;
	white-space: nowrap !important;
}
/* The line of an album's title under its cover: the meter sits on its right, facing the title */
[${MARK}-text] {
	position: relative !important;
	padding-right: 46px !important;
	box-sizing: border-box !important;
}
[${MARK}="card"] {
	position: absolute;
	right: 0;
	top: 50%;
	transform: translateY(-50%);
	display: inline-flex;
	align-items: center;
	line-height: 1;
}
/* Sidebar Plus' History rows are a grid: one more column for ours, after the title */
.sp-row:has(> [${MARK}="cell"]) {
	grid-template-columns: 64px 40px minmax(0, 3fr) ${COLUMN_WIDTH}px minmax(0, 2fr) 56px 24px !important;
}
.damocles-pm {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	pointer-events: auto;
}
[${MARK}="cell"] .damocles-pm {
	width: 100%;
}
.damocles-pm-bar {
	position: relative;
	display: inline-block;
	flex: 1 1 auto;
	min-width: 0;
	width: 100%;
	height: 4px;
	border-radius: 2px;
	overflow: hidden;
	background: color-mix(in srgb, currentColor 20%, transparent);
}
[${MARK}="card"] .damocles-pm-bar {
	flex: none;
	width: 36px;
}
.damocles-pm-fill {
	position: absolute;
	inset: 0 auto 0 0;
	border-radius: 2px;
	background: currentColor;
	opacity: 0.85;
}
.damocles-pm-number {
	font-size: 11px;
	opacity: 0.7;
	font-variant-numeric: tabular-nums;
	min-width: 2ch;
}
.damocles-pm[data-state="loading"] .damocles-pm-bar {
	opacity: 0.4;
}
`,
);

/** The score that fills the meter on the relative scale, and what it is ("the album's most popular track") */
export type Top = { score: number; label: string };

/**
 * Draws a meter in `holder`: `score` is TIDAL's (0 to 100), `top` the score that fills the meter (the album's or
 * artist's best on the relative scale). Writes to the DOM only when something changed.
 */
export const renderMeter = (holder: HTMLElement, score: number | null | undefined, top: Top | undefined, label: "Track" | "Album") => {
	const fullAt = storage.scale === "relative" && top !== undefined && top.score > 0 ? top.score : 100;
	const state = score === undefined ? "loading" : score === null ? "none" : "ok";
	const percent = typeof score === "number" ? Math.max(0, Math.min(100, Math.round((score / fullAt) * 100))) : 0;
	const key = `${state}|${percent}|${score}|${storage.showNumber}|${fullAt}|${top?.label}`;
	if (holder.dataset.pmKey === key) return;
	holder.dataset.pmKey = key;

	let meter = holder.querySelector<HTMLElement>(":scope > .damocles-pm");
	if (!meter) {
		meter = document.createElement("span");
		meter.className = "damocles-pm";
		meter.innerHTML = `<span class="damocles-pm-bar"><span class="damocles-pm-fill"></span></span><span class="damocles-pm-number"></span>`;
		holder.replaceChildren(meter);
	}
	meter.dataset.state = state;
	meter.querySelector<HTMLElement>(".damocles-pm-fill")!.style.width = `${percent}%`;
	const number = meter.querySelector<HTMLElement>(".damocles-pm-number")!;
	number.textContent = typeof score === "number" ? String(score) : "";
	number.style.display = storage.showNumber ? "" : "none";

	if (state === "loading") meter.title = `${label} popularity: loading…`;
	else if (state === "none") meter.title = `${label} popularity: not given by TIDAL`;
	else {
		const relative = fullAt !== 100 && top ? `\n${percent}% of ${top.label} (${fullAt})` : "";
		meter.title = `${label} popularity: ${score} / 100 on TIDAL${relative}`;
	}
};
