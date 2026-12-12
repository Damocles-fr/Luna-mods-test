import { TidalApi, redux } from "@luna/lib";
import React from "react";

import { imageUrl } from "./history";
import { navigate } from "./navigation";
import { BECAUSE_PAGE, BECAUSE_SECTION, storage } from "./storage";

/** One "Because you listened to <album>" section of TIDAL's Home */
type Source = { label: string; path: string; itemId: string };
type Card = { key: string; title: string; subtitle?: string; image?: string; path: string; test?: string; trackId?: string };
type Section = Source & { cards?: Card[]; error?: string };

const GENERIC = /^because you listened to\s*:?\s*$/i;
const MAX_CARDS = 24;
const REFRESH_MS = 10 * 60_000;

// What the page last did, for the diagnostic report
export const becauseState = { sources: 0, feed: "not read", errors: [] as string[] };

const itemIdOf = (path: string) => new URL(path, location.origin).searchParams.get("itemId") ?? path;

/** TIDAL's own v2 API (the one its Home uses), signed in as the user */
const tidalV2 = async (path: string, params: Record<string, string | number> = {}) => {
	const url = new URL(`https://api.tidal.com/v2/${path.replace(/^\//, "")}`);
	const state = redux.store.getState() as any;
	const defaults = { countryCode: state.session?.countryCode ?? "US", locale: "en_US", deviceType: "DESKTOP", platform: "DESKTOP" };
	for (const [key, value] of Object.entries({ ...defaults, ...params })) if (!url.searchParams.has(key)) url.searchParams.set(key, String(value));
	const headers: Record<string, string> = { ...(await TidalApi.getAuthHeaders()) };
	const userId = state.session?.userId ?? state.user?.meta?.id;
	if (userId !== undefined) headers["x-tidal-authenticated-userid"] = String(userId);
	const response = await fetch(url, { headers });
	if (!response.ok) throw new Error(`${response.status} ${response.statusText}`.trim());
	return response.json();
};

const walk = (root: unknown, visit: (node: any) => void) => {
	const seen = new Set<object>();
	const step = (node: any, depth: number) => {
		if (node === null || typeof node !== "object" || depth > 14 || seen.has(node)) return;
		seen.add(node);
		visit(node);
		for (const value of Object.values(node)) step(value, depth + 1);
	};
	step(root, 0);
};

/** The "Because you listened to" sections of TIDAL's Home, read from the API, in TIDAL's order */
const sourcesFromFeed = async (): Promise<Source[]> => {
	const feed = await tidalV2("home/feed/static", { limit: 40 });
	const found: Source[] = [];
	walk(feed, (node) => {
		for (const value of Object.values(node)) {
			if (typeof value !== "string" || !BECAUSE_SECTION.test(`/${value.replace(/^\//, "")}`)) continue;
			const path = `/${value.replace(/^\//, "")}`;
			const itemId = itemIdOf(path);
			if (found.some((source) => source.itemId === itemId)) continue;
			const names = [node.title, node.subtitle, node.subTitle, node.header?.title, node.item?.title, node.source?.title, node.data?.title];
			const label = names.find((name): name is string => typeof name === "string" && name.trim() !== "" && !GENERIC.test(name)) ?? "";
			found.push({ label, path, itemId });
		}
	});
	return found;
};

const fromApiItem = (type: string, data: any): Card | undefined => {
	if (data === null || typeof data !== "object" || data.id === undefined) return undefined;
	const artists = (data.artists ?? (data.artist ? [data.artist] : [])).map((artist: any) => artist?.name).filter(Boolean).join(", ");
	switch (type.toUpperCase()) {
		case "ALBUM":
			return { key: `album-${data.id}`, title: data.title, subtitle: artists, image: imageUrl(data.cover, 320), path: `/album/${data.id}`, test: `album-card-${data.id}` };
		case "ARTIST":
			return { key: `artist-${data.id}`, title: data.name, subtitle: "Artist", image: imageUrl(data.picture, 320), path: `/artist/${data.id}` };
		case "PLAYLIST":
			return {
				key: `playlist-${data.uuid ?? data.id}`,
				title: data.title,
				subtitle: data.creator?.name ?? "Playlist",
				image: imageUrl(data.squareImage ?? data.image, 320),
				path: `/playlist/${data.uuid ?? data.id}`,
			};
		case "MIX":
			return {
				key: `mix-${data.id}`,
				title: data.title ?? data.titleTextInfo?.text,
				subtitle: data.subTitle ?? data.subTitleTextInfo?.text,
				image: data.images?.MEDIUM?.url ?? data.images?.SMALL?.url ?? data.mixImages?.[0]?.url,
				path: `/mix/${data.id}`,
			};
		case "TRACK":
			return {
				key: `track-${data.id}`,
				title: data.title,
				subtitle: artists,
				image: imageUrl(data.album?.cover, 320),
				path: data.album?.id !== undefined ? `/album/${data.album.id}` : `/track/${data.id}`,
				trackId: String(data.id),
			};
	}
	return undefined;
};

/** Albums, artists, playlists... in a "View all" page's answer */
const cardsOf = (page: unknown) => {
	const cards: Card[] = [];
	walk(page, (node) => {
		if (typeof node.type !== "string" || node.data === undefined) return;
		const card = fromApiItem(node.type, node.data);
		if (card && card.title && !cards.some((known) => known.key === card.key)) cards.push(card);
	});
	return cards;
};

let cache: { at: number; sections: Section[] } | undefined;

/** The albums TIDAL's Home has suggestions for */
const loadSources = async (): Promise<Source[]> => {
	const seen: Source[] = [...storage.discovered]
		.filter((page) => BECAUSE_SECTION.test(page.path))
		.reverse()
		.map((page) => ({ label: page.label, path: page.path, itemId: itemIdOf(page.path) }));
	let fromFeed: Source[] = [];
	try {
		fromFeed = await sourcesFromFeed();
		becauseState.feed = `${fromFeed.length} sections`;
	} catch (err) {
		becauseState.feed = `failed: ${(err as Error).message}`;
	}
	// TIDAL's Home as it is now when it could be read (older albums drop out of it), else those seen on Home
	const sources = fromFeed.length > 0 ? fromFeed : seen;
	// Names seen on Home are the album's, the API's may be generic
	return sources.map((source) => ({
		...source,
		label: (seen.find((known) => known.itemId === source.itemId)?.label || source.label).replace(/^because you listened to\s*:?\s*/i, ""),
	}));
};

const loadSections = async (onUpdate: (sections: Section[]) => void) => {
	becauseState.errors = [];
	const sources = await loadSources();
	becauseState.sources = sources.length;
	const sections: Section[] = sources.map((source) => ({ ...source }));
	onUpdate([...sections]);
	for (const section of sections) {
		try {
			const page = await tidalV2(section.path, { limit: 50, offset: 0 });
			section.cards = cardsOf(page);
			if (!section.label && typeof page?.title === "string" && !GENERIC.test(page.title)) section.label = page.title.replace(/^because you listened to\s*/i, "");
		} catch (err) {
			section.error = (err as Error).message;
			becauseState.errors.push(`${section.label || section.itemId}: ${section.error}`);
		}
		onUpdate([...sections]);
	}
	cache = { at: Date.now(), sections };
};

const CardView = ({ card }: { card: Card }) => (
	<a
		className="sp-card"
		href={card.path}
		data-test={card.test}
		data-track-id={card.trackId}
		onClick={(event) => {
			event.preventDefault();
			navigate(card.path);
		}}
	>
		<span className="sp-card-image">{card.image ? <img src={card.image} loading="lazy" alt="" /> : <span>♪</span>}</span>
		<span className="sp-card-title">{card.title}</span>
		{card.subtitle && <span className="sp-card-sub">{card.subtitle}</span>}
	</a>
);

export const BecausePage = () => {
	const [sections, setSections] = React.useState<Section[] | undefined>(cache?.sections);
	const [loading, setLoading] = React.useState(false);

	const refresh = React.useCallback((force: boolean) => {
		if (!force && cache && Date.now() - cache.at < REFRESH_MS) return setSections(cache.sections);
		setLoading(true);
		loadSections(setSections).finally(() => setLoading(false));
	}, []);

	React.useEffect(() => {
		refresh(false);
		// The page stays mounted between visits: refresh when it's opened again
		const unloads = new Set<() => void>();
		redux.intercept("router/NAVIGATED", unloads, ({ search }) => {
			if (search === `?${BECAUSE_PAGE}`) refresh(false);
		});
		return () => unloads.forEach((unload) => unload());
	}, [refresh]);

	return (
		<div className="sp-page">
			<header className="sp-header">
				<h1>Because you listened to</h1>
				<div className="sp-meta">TIDAL's suggestions for the albums you played, all on one page</div>
				<div className="sp-actions">
					<button className="sp-btn" disabled={loading} onClick={() => refresh(true)}>
						{loading ? "Loading…" : "↻ Refresh"}
					</button>
				</div>
			</header>
			{sections !== undefined && sections.length === 0 && (
				<div className="sp-empty">No suggestions yet. Open Home once: TIDAL's “Because you listened to” sections are picked up from there.</div>
			)}
			{sections?.map((section) => (
				<section key={section.itemId} className="sp-shelf">
					<div className="sp-shelf-head">
						<h2>
							<span className="sp-shelf-kicker">Because you listened to</span> {section.label || "an album"}
						</h2>
						<a
							className="sp-link sp-view-all"
							href={section.path}
							onClick={(event) => {
								event.preventDefault();
								navigate(section.path);
							}}
						>
							View all
						</a>
					</div>
					{section.cards === undefined && !section.error && <div className="sp-empty">Loading…</div>}
					{section.error && <div className="sp-empty">Couldn't load this section ({section.error}). “View all” opens it in TIDAL.</div>}
					{section.cards?.length === 0 && <div className="sp-empty">Nothing in this section right now.</div>}
					{section.cards && section.cards.length > 0 && (
						<div className="sp-cards">
							{section.cards.slice(0, MAX_CARDS).map((card) => (
								<CardView key={card.key} card={card} />
							))}
						</div>
					)}
				</section>
			))}
		</div>
	);
};

export const BECAUSE_STYLES = `
.sp-shelf { margin-top: 28px; }
.sp-shelf-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.sp-shelf-head h2 { font-size: 20px; font-weight: 700; margin: 0; }
.sp-shelf-kicker { opacity: .6; font-weight: 500; }
.sp-view-all { font-size: 14px; opacity: .7; white-space: nowrap; }
.sp-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 18px; }
.sp-card { display: flex; flex-direction: column; gap: 4px; min-width: 0; color: inherit; text-decoration: none; }
.sp-card-image { aspect-ratio: 1; border-radius: 4px; overflow: hidden; background: rgba(255,255,255,.08); display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,.4); }
.sp-card-image img { width: 100%; height: 100%; object-fit: cover; transition: transform .2s; }
.sp-card:hover .sp-card-image img { transform: scale(1.04); }
.sp-card-title { font-size: 14px; font-weight: 500; margin-top: 4px; }
.sp-card-sub { font-size: 13px; opacity: .6; }
.sp-card-title, .sp-card-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
`;
