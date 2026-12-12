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
export const discographyState = { status: "not opened yet" };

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
			wasShown = shown;
		}, 500);
		return () => clearInterval(timer);
	}, [refresh]);

	const artist = data?.artist;
	return (
		<div className="sp-page">
			<header className="sp-header">
				<h1 className="sp-disc-head">
					{artist ? (
						<a className="sp-link" href={`/artist/${artist.id}`} onClick={open(`/artist/${artist.id}`)} title="Open the artist's page">
							{artist.name}
						</a>
					) : (
						"Artist Discography"
					)}
					<button className="sp-disc-refresh" onClick={() => void refresh(true)} title="Show the artist playing now" aria-label="Show the artist playing now">
						<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
							<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
						</svg>
					</button>
				</h1>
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
.sp-disc-head { display: flex; align-items: center; gap: 10px; }
.sp-disc-refresh { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; flex: none; border: 0; padding: 0; background: transparent; color: inherit; opacity: .45; cursor: pointer; border-radius: 50%; }
.sp-disc-refresh svg { display: block; }
.sp-disc-refresh:hover { opacity: 1; background: rgba(255,255,255,.1); }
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
