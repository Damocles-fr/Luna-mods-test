import { StyleTag } from "@luna/lib";

import { storage } from "./storage";
import { unloads } from "./unloads";

/** Every element the plugin adds carries this attribute, so it can find (and remove) its own and nothing else */
export const MARK = "data-damocles-popularity";

// The meter takes the text colour of where it sits (row, card), so it follows TIDAL's theme and theme plugins
new StyleTag(
	"damocles-popularity-meter",
	unloads,
	`
[${MARK}="cell"] {
	display: flex !important;
	align-items: center;
	justify-content: flex-start;
	flex: 0 0 76px !important;
	width: 76px !important;
	min-width: 76px !important;
	max-width: 76px !important;
	box-sizing: border-box;
	padding: 0 12px 0 4px;
	overflow: hidden;
}
[${MARK}="header"] {
	flex: 0 0 76px !important;
	width: 76px !important;
	min-width: 76px !important;
	max-width: 76px !important;
	box-sizing: border-box;
	padding-left: 4px;
	cursor: default !important;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
[${MARK}="card"] {
	display: inline-flex;
	align-items: center;
	vertical-align: middle;
	margin-left: 8px;
}
.damocles-pm {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	pointer-events: auto;
}
.damocles-pm-bar {
	position: relative;
	display: inline-block;
	width: 48px;
	height: 4px;
	border-radius: 2px;
	overflow: hidden;
	background: color-mix(in srgb, currentColor 20%, transparent);
}
[${MARK}="card"] .damocles-pm-bar {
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
