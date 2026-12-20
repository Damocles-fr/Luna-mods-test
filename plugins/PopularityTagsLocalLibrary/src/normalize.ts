/** Title or name for comparison: lower case, no accents, no apostrophes, no "(...)", "[...]", " - suffix" or "feat. ...", only letters and digits */
export const norm = (s: string | undefined | null): string => {
	const n = String(s ?? "")
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\(.*?\)|\[.*?\]/g, " ")
		.replace(/\s[-–—]\s.*$/, " ")
		.replace(/\s(feat\.?|ft\.?|featuring)\s.*$/, " ")
		.replace(/&/g, " and ")
		.replace(/['’ʼ`´]/g, "")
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
		.replace(/['’ʼ`´]/g, "")
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.replace(/^the /, "")
		.trim();

/** Artist name, looser: also without "the" and "and" anywhere ("The Mama's & The Papa's" = "The Mamas and the Papas") */
export const normLoose = (s: string | undefined | null) => {
	const n = normName(s)
		.replace(/\b(the|and)\b/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	return n || normName(s);
};

/** Same artist name (loose comparison) */
export const sameName = (a: string | undefined | null, b: string | undefined | null) => normLoose(a) !== "" && normLoose(a) === normLoose(b);

/** Kinds of recording that are a different version of the song: such a file gets the score of its own version.
 * Everything else (remaster, deluxe, anniversary edition, radio/single edit, mono/stereo mix, explicit/clean,
 * re-recording...) is the same song: the most popular version wins. */
const KIND_FAMILIES: [string, RegExp][] = [
	["live", /\b(live|in concert|en concert|en vivo|ao vivo|concert)\b/i],
	["remix", /\b(remix(es|ed)?|remixx|rmx|club mix|extended mix|dub mix|dance mix|vip mix|bootleg|mash ?up|mixed|re-?edit|rework|nightcore)\b/i],
	["acoustic", /\b(acoustic|acoustique|unplugged|stripped|piano version|piano mix)\b/i],
	["instrumental", /\b(instrumental|karaoke|backing track|minus one)\b/i],
	["demo", /\b(demo|alternate( take| version| mix)?|alt\.? take|take \d+|outtake|rehearsal|work ?tape|early version|rough mix|sketch)\b/i],
	["session", /\b(sessions?|like a version|in studio|spotify singles?)\b/i],
	["a cappella", /\b(a ?cappella|acapella|vocals? only)\b/i],
	["speed", /\b(sped up|speed up|slowed|reverb|8d)\b/i],
	["orchestral", /\b(orchestral|symphonic|orchestra version|with orchestra)\b/i],
	["reprise", /\breprise\b/i],
	["interlude", /\binterlude\b/i],
	["cover", /\bcover\b/i],
];

/** The parts of a title that describe the version: what is in brackets, after " - ", and TIDAL's version field.
 * The main title is not used, so "Live Forever" or "Mixtape" are not taken for a live version or a remix */
export const versionText = (title: string | undefined | null, version?: string | null) => {
	const t = String(title ?? "");
	const parts = [...t.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].map((m) => m[1] ?? m[2] ?? "");
	const dash = /\s[-–—]\s(.*)$/.exec(t.replace(/\(.*?\)|\[.*?\]/g, " "));
	if (dash) parts.push(dash[1]);
	if (version) parts.push(version);
	return parts.join(" | ");
};

/** Kinds of a version ("live", "remix"...), empty for the studio song and its remasters / editions */
export const kindsOf = (title: string | undefined | null, version?: string | null) => {
	const text = versionText(title, version);
	return new Set(KIND_FAMILIES.filter(([, re]) => re.test(text)).map(([k]) => k));
};

/** Same kinds (both studio, or both "live", or both "live + acoustic"...) */
export const sameKinds = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((k) => b.has(k));

/** Title with its version details, for comparison: "Get Out (Hansa Session)" = "Get Out" + version "Hansa Session" */
export const normFull = (title: string | undefined | null, version?: string | null) => normName(`${title ?? ""} ${version ?? ""}`);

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

/** Similarity of two normalized titles, 0 to 1 (Dice coefficient on letter pairs) */
export const similarity = (a: string, b: string) => {
	if (a === b) return 1;
	if (a.length < 2 || b.length < 2) return 0;
	const pairs = new Map<string, number>();
	for (let i = 0; i < a.length - 1; i++) {
		const p = a.slice(i, i + 2);
		pairs.set(p, (pairs.get(p) ?? 0) + 1);
	}
	let common = 0;
	for (let i = 0; i < b.length - 1; i++) {
		const p = b.slice(i, i + 2);
		const n = pairs.get(p) ?? 0;
		if (n > 0) {
			common++;
			pairs.set(p, n - 1);
		}
	}
	return (2 * common) / (a.length - 1 + b.length - 1);
};
