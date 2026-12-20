/** Title or name for comparison: lower case, no accents, no "(...)", "[...]", " - suffix" or "feat. ...", only letters and digits */
export const norm = (s: string | undefined | null): string => {
	const n = String(s ?? "")
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\(.*?\)|\[.*?\]/g, " ")
		.replace(/\s[-–—]\s.*$/, " ")
		.replace(/\s(feat\.?|ft\.?|featuring)\s.*$/, " ")
		.replace(/&/g, " and ")
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();
	// A title that is only brackets, e.g. "(Untitled)"
	return n || normName(s);
};

/** Name for comparison (artists): same as norm, but keeps what is in brackets and after " - " */
export const normName = (s: string | undefined | null) =>
	String(s ?? "")
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/&/g, " and ")
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.replace(/^the /, "")
		.trim();

/** Versions that are a different kind of recording: excluded unless the local file is that kind too */
export const OTHER_KIND =
	/\b(live|in concert|remix|remixed|remixx|mix|acoustic|unplugged|instrumental|karaoke|demo|alternate|alt\.? take|take \d+|session|rehearsal|backing track|a ?cappella|sped up|slowed|radio edit|reprise)\b/i;

const KIND_FAMILIES: [string, RegExp][] = [
	["live", /\b(live|in concert)\b/i],
	["remix", /\b(remix|remixed|remixx|mix)\b/i],
	["acoustic", /\b(acoustic|unplugged)\b/i],
	["instrumental", /\b(instrumental|karaoke|backing track)\b/i],
	["demo", /\b(demo|alternate|alt\.? take|take \d+|session|rehearsal)\b/i],
	["a cappella", /\ba ?cappella\b/i],
	["speed", /\b(sped up|slowed)\b/i],
	["edit", /\bradio edit\b/i],
	["reprise", /\breprise\b/i],
];
/** Kinds of recording named in a title or version ("live", "remix"...) */
export const kindsOf = (text: string) => new Set(KIND_FAMILIES.filter(([, re]) => re.test(text)).map(([k]) => k));

/** Album artist values that mean "compilation": tracks are then grouped by their own artist */
export const VARIOUS =
	/^(various( artists)?|va|v\.a\.?|artistes divers|divers|multi[- ]?artistes|compilation|verschiedene( interpreten)?|varios( artistas)?)$/i;

const ISRC = /[A-Z]{2}[A-Z0-9]{3}\d{7}/g;
/** Every ISRC found in the tag values (files can hold several, in one value or several) */
export const isrcsOf = (values: string[] | undefined) => [...new Set((values ?? []).join(" ").toUpperCase().match(ISRC) ?? [])];

/** TIDAL track id from a TIDAL link in COMMENT (http(s)://(www.)tidal.com/(browse/)track/123) */
export const tidalIdOf = (values: string[] | undefined) => {
	for (const v of values ?? []) {
		const m = /tidal\.com\/(?:browse\/)?track\/(\d+)/i.exec(v);
		if (m) return m[1];
	}
	return undefined;
};

/** TIDAL key → usual notation: "Am", "F#", "Eb"... */
export const keyOf = (key?: string, scale?: string) => {
	if (!key || key === "UNKNOWN") return undefined;
	const note = key.replace("Sharp", "#");
	const minor = /MINOR|AEOLIAN|DORIAN|PHRYGIAN|LOCRIAN/.test(scale ?? "");
	return note + (minor ? "m" : "");
};

/** Rounds to 3 significant figures (followers) */
export const round3 = (n: number) => {
	if (n < 1000) return n;
	const p = Math.pow(10, Math.floor(Math.log10(n)) - 2);
	return Math.round(n / p) * p;
};
