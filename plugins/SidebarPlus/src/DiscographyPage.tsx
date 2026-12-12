import { MediaItem, TidalApi, type redux } from "@luna/lib";
import React from "react";

import { imageUrl } from "./history";
import { navigate } from "./navigation";
import { DISCOGRAPHY_PAGE } from "./storage";

type ArtistRef = { id: redux.ItemId; name: string };
type AlbumItem = { id: redux.ItemId; title: string; cover?: string; releaseDate?: string; type?: string; explicit?: boolean; numberOfTracks?: number };
type Discography = { artist: ArtistRef; albums: AlbumItem[]; eps: AlbumItem[] };

const PAGE_SIZE = 100;
const MAX_ITEMS = 500;

/** What the page loaded last, for the diagnostic report */
export const discographyState = { status: "not opened yet", icon: "not shown yet" };

/** The artist of the track playing (its first artist) */
const playingArtist = async (): Promise<ArtistRef | undefined> => {
	const item = await MediaItem.fromPlaybackContext().catch(() => undefined);
	const tidalItem = item?.tidalItem as any;
	const artist = tidalItem?.artists?.[0] ?? tidalItem?.artist;
	return artist?.id === undefined ? undefined : { id: artist.id, name: String(artist.name ?? "") };
};

/** Every release of one kind: albums (TIDAL's default), or EPs and singles */
const releases = async (artistId: redux.ItemId, filter?: "EPSANDSINGLES") => {
	const items: AlbumItem[] = [];
	for (let offset = 0; offset < MAX_ITEMS; offset += PAGE_SIZE) {
		const url = `https://desktop.tidal.com/v1/artists/${artistId}/albums?${TidalApi.queryArgs()}&limit=${PAGE_SIZE}&offset=${offset}${filter ? `&filter=${filter}` : ""}`;
		const page = await TidalApi.fetch<{ items?: AlbumItem[]; totalNumberOfItems?: number }>(url);
		items.push(...(page?.items ?? []));
		if (!page?.items?.length || items.length >= (page.totalNumberOfItems ?? 0)) break;
	}
	// Newest first
	return items.sort((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""));
};

const load = async (artist: ArtistRef): Promise<Discography> => {
	const [albums, eps] = await Promise.all([releases(artist.id), releases(artist.id, "EPSANDSINGLES")]);
	return { artist, albums, eps };
};

const open = (path: string) => (event: React.MouseEvent) => {
	event.preventDefault();
	navigate(path);
};

const Card = ({ album }: { album: AlbumItem }) => {
	const path = `/album/${album.id}`;
	const year = album.releaseDate?.slice(0, 4);
	return (
		<a className="sp-disc-card" href={path} onClick={open(path)} title={album.title} data-test={`album-card-${album.id}`}>
			<span className="sp-disc-cover">{album.cover && <img src={imageUrl(album.cover, 320)} alt="" loading="lazy" />}</span>
			<span className="sp-disc-title">
				{album.title}
				{album.explicit && <span className="sp-disc-badge">E</span>}
			</span>
			<span className="sp-disc-sub">
				{[year, album.type === "SINGLE" ? "Single" : album.type === "EP" ? "EP" : undefined, album.numberOfTracks ? `${album.numberOfTracks} tracks` : undefined]
					.filter(Boolean)
					.join(" · ")}
			</span>
		</a>
	);
};

const Section = ({ title, items }: { title: string; items: AlbumItem[] }) => (
	<section className="sp-disc-section">
		<h2>
			{title} <span className="sp-disc-count">{items.length}</span>
		</h2>
		{items.length === 0 ? <div className="sp-empty">None on TIDAL</div> : <div className="sp-disc-grid">{items.map((album) => <Card key={album.id} album={album} />)}</div>}
	</section>
);

/**
 * The playing artist's discography: albums, then EPs and singles, newest first. It follows the track playing each
 * time the page is opened (and with Refresh).
 */
let canvasContext: CanvasRenderingContext2D | null | undefined;
const measuringContext = () => (canvasContext === undefined ? (canvasContext = document.createElement("canvas").getContext("2d")) : canvasContext);

export const DiscographyPage = () => {
	const [data, setData] = React.useState<Discography>();
	const [state, setState] = React.useState<"loading" | "ready" | "nothing" | "error">("loading");
	const loadedFor = React.useRef<string | undefined>(undefined);

	const refresh = React.useCallback(async (force = false) => {
		const artist = await playingArtist();
		if (!artist) {
			setState("nothing");
			discographyState.status = "nothing playing";
			return;
		}
		if (!force && loadedFor.current === String(artist.id)) return;
		loadedFor.current = String(artist.id);
		setState("loading");
		try {
			const discography = await load(artist);
			setData(discography);
			setState("ready");
			discographyState.status = `${artist.name} (${artist.id}): ${discography.albums.length} albums, ${discography.eps.length} EPs and singles`;
		} catch (error) {
			setState("error");
			loadedFor.current = undefined;
			discographyState.status = `${artist.name} (${artist.id}): ${error instanceof Error ? error.message : String(error)}`;
		}
	}, []);

	// The page stays mounted between visits: each visit shows the artist playing then
	React.useEffect(() => {
		let wasShown = false;
		const timer = setInterval(() => {
			const shown = location.search === `?${DISCOGRAPHY_PAGE}`;
			if (shown && !wasShown) void refresh();
			if (shown) alignIcon();
			wasShown = shown;
		}, 500);
		return () => clearInterval(timer);
	}, [refresh]);

	// The refresh icon is centered on the middle of the name's capital letters (measured: TIDAL's fonts and styles vary)
	const baseline = React.useRef<HTMLSpanElement>(null);
	const icon = React.useRef<HTMLSpanElement>(null);
	const alignIcon = React.useCallback(() => {
		const marker = baseline.current;
		const button = icon.current;
		const title = marker?.parentElement;
		if (!marker || !button || !title) return;
		button.style.transform = "";
		const base = marker.getBoundingClientRect().top;
		const box = button.getBoundingClientRect();
		if (box.height === 0) return;
		// Middle of the name's lowercase letters (x-height), from the font TIDAL really uses: capitals' middle looks too high
		const text = title.querySelector("a") ?? title;
		const font = getComputedStyle(text);
		const context = measuringContext();
		let ascent = parseFloat(font.fontSize) * 0.52;
		if (context) {
			context.font = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
			const measured = context.measureText("xoaesn").actualBoundingBoxAscent;
			if (measured > 0) ascent = measured;
		}
		const shift = Math.round((base - ascent / 2 - (box.top + box.height / 2)) * 10) / 10;
		if (Math.abs(shift) <= 40) button.style.transform = `translateY(${shift}px)`;
		const titleBox = text.getBoundingClientRect();
		const after = button.getBoundingClientRect();
		discographyState.icon = `${Math.round(box.left - titleBox.right)}px right of the name, moved ${shift}px; name ${Math.round(titleBox.top)}-${Math.round(titleBox.bottom)}px, baseline ${Math.round(base)}px, lowercase ${Math.round(ascent)}px tall (${font.fontSize} ${font.fontFamily.slice(0, 30)}), icon ${Math.round(after.top)}-${Math.round(after.bottom)}px`;
	}, []);
	React.useLayoutEffect(alignIcon);

	const artist = data?.artist;
	return (
		<div className="sp-page">
			<header className="sp-header sp-disc-head" style={{ display: "flex", alignItems: "flex-start", justifyContent: "flex-start", gap: "8px", margin: "0 0 6px", padding: 0 }}>
				<h1 style={{ margin: 0, padding: 0, flex: "0 1 auto", width: "auto", minWidth: 0 }}>
					{artist ? (
						<a className="sp-link" href={`/artist/${artist.id}`} onClick={open(`/artist/${artist.id}`)} title="Open the artist's page">
							{artist.name}
						</a>
					) : (
						"Artist Discography"
					)}
					<span ref={baseline} style={{ display: "inline-block", width: 0, height: 0, verticalAlign: "baseline" }} />
				</h1>
				<span
					ref={icon}
					role="button"
					tabIndex={0}
					className="sp-disc-refresh"
					onClick={() => void refresh(true)}
					onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && void refresh(true)}
					title="Show the artist playing now"
					aria-label="Show the artist playing now"
					style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", position: "static", flex: "none", width: "28px", height: "28px", margin: 0, padding: 0, border: 0, borderRadius: "50%", background: "transparent", color: "inherit", cursor: "pointer" }}
				>
					<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style={{ display: "block", position: "static", margin: 0, width: "18px", height: "18px" }}>
						<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
				</span>
			</header>
			{state === "nothing" && <div className="sp-empty">Play a track to see its artist's discography.</div>}
			{state === "error" && <div className="sp-empty">TIDAL didn't send this artist's discography. Refresh to try again.</div>}
			{state === "loading" && !data && <div className="sp-empty">Loading…</div>}
			{data && (
				<div className={state === "loading" ? "sp-disc sp-disc-loading" : "sp-disc"}>
					<Section title="Albums" items={data.albums} />
					<Section title="EPs & Singles" items={data.eps} />
				</div>
			)}
		</div>
	);
};

export const DISCOGRAPHY_STYLES = `
.sp-disc-loading { opacity: .5; }
.sp-disc-refresh { opacity: .45; }
.sp-disc-refresh:hover, .sp-disc-refresh:focus-visible { opacity: 1; background: rgba(255,255,255,.1) !important; outline: none; }
.sp-disc-section h2 { font-size: 22px; font-weight: 700; margin: 18px 0 12px; }
.sp-disc-count { font-size: 15px; font-weight: 500; opacity: .5; margin-left: 6px; }
.sp-disc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 16px 16px; }
.sp-disc-card { display: flex; flex-direction: column; min-width: 0; color: inherit; text-decoration: none; }
.sp-disc-cover { display: block; width: 100%; aspect-ratio: 1 / 1; border-radius: 4px; overflow: hidden; background: rgba(255,255,255,.06); }
.sp-disc-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sp-disc-card:hover .sp-disc-cover img { filter: brightness(.8); }
.sp-disc-title { margin-top: 8px; font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-disc-card:hover .sp-disc-title { text-decoration: underline; }
.sp-disc-badge { display: inline-block; margin-left: 6px; padding: 0 4px; border-radius: 3px; font-size: 10px; line-height: 14px; background: rgba(255,255,255,.2); vertical-align: 2px; }
.sp-disc-sub { margin-top: 2px; font-size: 13px; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
`;
