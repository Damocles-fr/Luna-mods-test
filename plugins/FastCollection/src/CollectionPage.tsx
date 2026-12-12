import { redux } from "@luna/lib";
import React from "react";

import { imageUrl, navigate, openMenu, playAlbum } from "./actions";
import { ensure, snapshot, subscribe, type Album, type Artist } from "./favorites";
import { kindOfPage, openGrid, openList } from "./navigation";
import { setAlbumSort, setArtistSort, storage, type AlbumSortBy, type ArtistSortBy, type Kind } from "./storage";

const ROW_HEIGHT = 60;
/** Rows drawn above and below the screen */
const OVERSCAN = 12;

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
const number = new Intl.NumberFormat();
const fold = (text: string) =>
	text
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();

const formatDuration = (seconds?: number) => {
	if (seconds === undefined || !Number.isFinite(seconds)) return "";
	const minutes = Math.round(seconds / 60);
	return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}` : `${minutes} min`;
};
const formatAdded = (at: number) => (at ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const yearOf = (released?: string) => released?.slice(0, 4) ?? "";

/** The rows on screen, the rest of the list being empty space: thousands of favorites scroll as fast as a few */
const useVisibleRange = (list: React.RefObject<HTMLDivElement | null>, count: number) => {
	const [range, setRange] = React.useState({ start: 0, end: Math.min(count, 40) });
	React.useLayoutEffect(() => {
		let frame = 0;
		const update = () => {
			frame = 0;
			const element = list.current;
			if (!element) return;
			const { top } = element.getBoundingClientRect();
			const start = Math.max(0, Math.floor(-top / ROW_HEIGHT) - OVERSCAN);
			const end = Math.min(count, Math.ceil((window.innerHeight - top) / ROW_HEIGHT) + OVERSCAN);
			setRange((last) => (last.start === start && last.end === end ? last : { start, end: Math.max(start, end) }));
		};
		const schedule = () => {
			if (frame === 0) frame = requestAnimationFrame(update);
		};
		update();
		// TIDAL's page scrolls in one of its own elements: listen to every scroll
		document.addEventListener("scroll", schedule, { capture: true, passive: true });
		window.addEventListener("resize", schedule);
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("scroll", schedule, { capture: true });
			window.removeEventListener("resize", schedule);
		};
	}, [list, count]);
	return range;
};

const useFavorites = <K extends Kind>(kind: K) => React.useSyncExternalStore(subscribe(kind), () => snapshot(kind));

const useStorage = <T,>(read: () => T) => {
	const [value, setValue] = React.useState(read);
	return [
		value,
		(next: T, save: (value: T) => void) => {
			save(next);
			setValue(next);
		},
	] as const;
};

const Link = ({ path, children, className = "fc-link" }: { path: string; children: React.ReactNode; className?: string }) => (
	<a
		className={className}
		href={path}
		onClick={(event) => {
			event.preventDefault();
			event.stopPropagation();
			navigate(path);
		}}
	>
		{children}
	</a>
);

const Image = ({ id, size, round }: { id?: string; size: number; round?: boolean }) => {
	const url = storage.images ? imageUrl(id, size) : undefined;
	return (
		<span className={`fc-image${round ? " fc-round" : ""}`}>
			{url ? (
				<img src={url} alt="" decoding="async" draggable={false} onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
			) : (
				<span>{round ? "♫" : "♪"}</span>
			)}
		</span>
	);
};

const QUALITY: [string, string][] = [
	["DOLBY_ATMOS", "Atmos"],
	["HIRES_LOSSLESS", "Max"],
];

const AlbumRow = ({ album, top }: { album: Album; top: number }) => (
	<div
		className="fc-row fc-album-row"
		style={{ transform: `translateY(${top}px)` }}
		// Lets other plugins (Middle Click Queue…) find the album
		data-test={`album-card-${album.id}`}
		data-album-id={album.id}
		onClick={() => navigate(`/album/${album.id}`)}
		onContextMenu={(event) => {
			event.preventDefault();
			openMenu("album", album.id, [event.clientX, event.clientY]);
		}}
		title="Click to open, click the cover to play, right-click for TIDAL's menu"
	>
		<button
			className="fc-cover"
			onClick={(event) => {
				event.stopPropagation();
				playAlbum(album.id);
			}}
			title="Play"
		>
			<Image id={album.cover} size={80} />
			<span className="fc-play">▶</span>
		</button>
		<div className="fc-main">
			<div className="fc-title">
				<Link path={`/album/${album.id}`} className="fc-link fc-strong">
					{album.title}
				</Link>
				{album.version && <span className="fc-version"> ({album.version})</span>}
				{album.explicit && <span className="fc-badge">E</span>}
				{QUALITY.filter(([tag]) => album.tags?.includes(tag)).map(([tag, label]) => (
					<span key={tag} className="fc-badge fc-quality">
						{label}
					</span>
				))}
				{album.type && album.type !== "ALBUM" && <span className="fc-type">{album.type === "SINGLE" ? "Single" : album.type}</span>}
			</div>
			<div className="fc-sub">
				{album.artists.map((artist, index) => (
					<React.Fragment key={`${artist.id}-${index}`}>
						{index > 0 && ", "}
						<Link path={`/artist/${artist.id}`}>{artist.name}</Link>
					</React.Fragment>
				))}
			</div>
		</div>
		<span className="fc-cell">{yearOf(album.released)}</span>
		<span className="fc-cell">{album.tracks !== undefined ? `${album.tracks} ${album.tracks === 1 ? "track" : "tracks"}` : ""}</span>
		<span className="fc-cell">{formatDuration(album.duration)}</span>
		<span className="fc-cell">{formatAdded(album.added)}</span>
	</div>
);

const ArtistRow = ({ artist, top }: { artist: Artist; top: number }) => (
	<div
		className="fc-row fc-artist-row"
		style={{ transform: `translateY(${top}px)` }}
		data-artist-id={artist.id}
		onClick={() => navigate(`/artist/${artist.id}`)}
		onContextMenu={(event) => {
			event.preventDefault();
			openMenu("artist", artist.id, [event.clientX, event.clientY]);
		}}
		title="Click to open, right-click for TIDAL's menu"
	>
		<Image id={artist.picture} size={160} round />
		<div className="fc-main">
			<div className="fc-title">
				<Link path={`/artist/${artist.id}`} className="fc-link fc-strong">
					{artist.name}
				</Link>
			</div>
		</div>
		<span className="fc-cell">{artist.popularity ?? ""}</span>
		<span className="fc-cell">{formatAdded(artist.added)}</span>
	</div>
);

type Column<T extends string> = { label: string; by?: T; className?: string };

const ALBUM_SORTS: { by: AlbumSortBy; label: string; desc: boolean }[] = [
	{ by: "added", label: "Date added", desc: true },
	{ by: "title", label: "Title", desc: false },
	{ by: "artist", label: "Artist", desc: false },
	{ by: "released", label: "Release date", desc: true },
	{ by: "popularity", label: "Popularity", desc: true },
	{ by: "length", label: "Length", desc: true },
];
const ARTIST_SORTS: { by: ArtistSortBy; label: string; desc: boolean }[] = [
	{ by: "added", label: "Date added", desc: true },
	{ by: "name", label: "Name", desc: false },
	{ by: "popularity", label: "Popularity", desc: true },
];
const ALBUM_COLUMNS: Column<AlbumSortBy>[] = [
	{ label: "" },
	{ label: "Title", by: "title" },
	{ label: "Year", by: "released" },
	{ label: "Tracks" },
	{ label: "Length", by: "length" },
	{ label: "Added", by: "added" },
];
const ARTIST_COLUMNS: Column<ArtistSortBy>[] = [
	{ label: "" },
	{ label: "Name", by: "name" },
	{ label: "Popularity", by: "popularity" },
	{ label: "Added", by: "added" },
];

const TYPES: { value: string; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "ALBUM", label: "Albums" },
	{ value: "EP", label: "EPs" },
	{ value: "SINGLE", label: "Singles" },
];

const compareAlbums = (by: AlbumSortBy) => {
	const byTitle = (a: Album, b: Album) => collator.compare(a.title, b.title);
	const byArtist = (a: Album, b: Album) => collator.compare(a.artists[0]?.name ?? "", b.artists[0]?.name ?? "");
	switch (by) {
		case "title":
			return (a: Album, b: Album) => byTitle(a, b) || byArtist(a, b);
		case "artist":
			// An artist's albums oldest first, like a discography
			return (a: Album, b: Album) => byArtist(a, b) || (a.released ?? "").localeCompare(b.released ?? "") || byTitle(a, b);
		case "released":
			return (a: Album, b: Album) => (a.released ?? "").localeCompare(b.released ?? "") || byArtist(a, b);
		case "popularity":
			return (a: Album, b: Album) => (a.popularity ?? 0) - (b.popularity ?? 0) || byTitle(a, b);
		case "length":
			return (a: Album, b: Album) => (a.duration ?? 0) - (b.duration ?? 0) || byTitle(a, b);
		default:
			return (a: Album, b: Album) => a.added - b.added;
	}
};
const compareArtists = (by: ArtistSortBy) => {
	switch (by) {
		case "name":
			return (a: Artist, b: Artist) => collator.compare(a.name, b.name);
		case "popularity":
			return (a: Artist, b: Artist) => (a.popularity ?? 0) - (b.popularity ?? 0) || collator.compare(a.name, b.name);
		default:
			return (a: Artist, b: Artist) => a.added - b.added;
	}
};

const searchText = (item: Album | Artist) =>
	"title" in item
		? fold(`${item.title} ${item.version ?? ""} ${item.artists.map((artist) => artist.name).join(" ")} ${yearOf(item.released)}`)
		: fold(item.name);

export const CollectionPage = ({ kind }: { kind: Kind }) => {
	const loaded = useFavorites(kind);
	const [query, setQuery] = React.useState("");
	const [albumSort, saveAlbumSort] = useStorage(() => ({ ...storage.albumSort }));
	const [artistSort, saveArtistSort] = useStorage(() => ({ ...storage.artistSort }));
	const [albumType, saveAlbumType] = useStorage(() => String(storage.albumType));
	const top = React.useRef<HTMLDivElement>(null);
	const list = React.useRef<HTMLDivElement>(null);
	const filterInput = React.useRef<HTMLInputElement>(null);

	// Load when opened, and again when it's opened later (the page stays mounted between visits)
	React.useEffect(() => {
		ensure(kind);
		const unloads = new Set<() => void>();
		redux.intercept("router/NAVIGATED", unloads, ({ search }) => {
			if (kindOfPage(search) === kind) ensure(kind);
		});
		return () => unloads.forEach((unload) => unload());
	}, [kind]);

	const sort = kind === "albums" ? albumSort : artistSort;
	const items = loaded.items as (Album | Artist)[];

	const indexed = React.useMemo(() => items.map((item) => ({ item, text: searchText(item) })), [items]);

	const typeCounts = React.useMemo(() => {
		const counts: Record<string, number> = { all: items.length };
		if (kind === "albums") for (const item of items as Album[]) counts[item.type ?? "ALBUM"] = (counts[item.type ?? "ALBUM"] ?? 0) + 1;
		return counts;
	}, [items, kind]);

	const visible = React.useMemo(() => {
		const words = fold(query).split(/\s+/).filter(Boolean);
		let shown = indexed.filter(({ text }) => words.every((word) => text.includes(word))).map(({ item }) => item);
		if (kind === "albums" && albumType !== "all") shown = shown.filter((item) => ((item as Album).type ?? "ALBUM") === albumType);
		const compare = kind === "albums" ? compareAlbums(albumSort.by) : compareArtists(artistSort.by);
		shown.sort(compare as (a: Album | Artist, b: Album | Artist) => number);
		if (sort.desc) shown.reverse();
		return shown;
	}, [indexed, query, kind, albumType, albumSort, artistSort, sort.desc]);

	// Back to the top of the list when it's sorted or filtered again
	React.useEffect(() => {
		const element = top.current;
		if (element && element.getBoundingClientRect().top < 0) element.scrollIntoView({ block: "start" });
	}, [query, albumType, albumSort, artistSort]);

	const range = useVisibleRange(list, visible.length);

	const setSort = (by: string, desc?: boolean) => {
		const options = kind === "albums" ? ALBUM_SORTS : ARTIST_SORTS;
		const nextDesc = desc ?? (sort.by === by ? !sort.desc : (options.find((option) => option.by === by)?.desc ?? false));
		if (kind === "albums") saveAlbumSort({ by: by as AlbumSortBy, desc: nextDesc }, (value) => setAlbumSort(value.by, value.desc));
		else saveArtistSort({ by: by as ArtistSortBy, desc: nextDesc }, (value) => setArtistSort(value.by, value.desc));
	};

	const noun = kind === "albums" ? "albums" : "artists";
	const total = loaded.items.length;
	const columns = (kind === "albums" ? ALBUM_COLUMNS : ARTIST_COLUMNS) as Column<string>[];

	return (
		<div className="fc-page" ref={top}>
			<header className="fc-header">
				<div className="fc-heading">
					<h1>{kind === "albums" ? "Albums" : "Artists"}</h1>
					<div className="fc-tabs" role="tablist">
						{(["albums", "artists"] as Kind[]).map((other) => (
							<button
								key={other}
								role="tab"
								aria-selected={other === kind}
								className={other === kind ? "fc-tab fc-on" : "fc-tab"}
								onClick={() => other !== kind && openList(other)}
							>
								{other === "albums" ? "Albums" : "Artists"}
							</button>
						))}
					</div>
					<span className="fc-spacer" />
					<button className="fc-btn" disabled={loaded.loading} onClick={() => ensure(kind, true)} title="Load the list from TIDAL again">
						{loaded.loading ? "Loading…" : "↻ Refresh"}
					</button>
					<button className="fc-btn" onClick={() => openGrid(kind)} title="Show TIDAL's own page (a List view button brings this list back)">
						▦ Grid view
					</button>
				</div>
				<div className="fc-meta">
					{visible.length !== total ? `${number.format(visible.length)} of ${number.format(total)} ${noun}` : `${number.format(total)} ${noun}`}
					{loaded.loading && <span> · Loading{loaded.total ? ` ${number.format(loaded.total)}` : ""}…</span>}
					{loaded.error && (
						<span className="fc-error">
							{" "}
							· Couldn't load ({loaded.error}).{" "}
							<button className="fc-text-btn" onClick={() => ensure(kind, true)}>
								Retry
							</button>
						</span>
					)}
				</div>
			</header>

			<div className="fc-toolbar">
				<input
					ref={filterInput}
					className="fc-filter"
					placeholder={kind === "albums" ? "Filter by title, artist or year" : "Filter by name"}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Escape") setQuery("");
					}}
				/>
				<label className="fc-sort">
					<span>Sort</span>
					<select
						value={sort.by}
						onChange={(event) =>
							setSort(event.target.value, (kind === "albums" ? ALBUM_SORTS : ARTIST_SORTS).find((option) => option.by === event.target.value)?.desc)
						}
					>
						{(kind === "albums" ? ALBUM_SORTS : ARTIST_SORTS).map((option) => (
							<option key={option.by} value={option.by}>
								{option.label}
							</option>
						))}
					</select>
				</label>
				<button
					className="fc-btn fc-icon-btn"
					onClick={() => setSort(sort.by, !sort.desc)}
					title={sort.desc ? "Descending: click for ascending" : "Ascending: click for descending"}
				>
					{sort.desc ? "↓" : "↑"}
				</button>
				{kind === "albums" && (
					<div className="fc-tabs fc-types">
						{TYPES.filter((type) => type.value === "all" || (typeCounts[type.value] ?? 0) > 0).map((type) => (
							<button
								key={type.value}
								className={albumType === type.value ? "fc-tab fc-on" : "fc-tab"}
								onClick={() => saveAlbumType(type.value, (value) => (storage.albumType = String(value)))}
							>
								{type.label} <span className="fc-count">{number.format(typeCounts[type.value] ?? 0)}</span>
							</button>
						))}
					</div>
				)}
			</div>

			<div className={`fc-columns ${kind === "albums" ? "fc-album-row" : "fc-artist-row"}`}>
				{columns.map((column, index) => (
					<span key={index} className={column.by ? "fc-col fc-sortable" : "fc-col"} onClick={() => column.by && setSort(column.by)}>
						{column.label}
						{column.by && column.by === sort.by ? (sort.desc ? " ↓" : " ↑") : ""}
					</span>
				))}
			</div>

			{total === 0 && !loaded.loading && !loaded.error && <div className="fc-empty">No favorite {noun} yet.</div>}
			{total > 0 && visible.length === 0 && <div className="fc-empty">No {noun.slice(0, -1)} matches this filter.</div>}

			<div ref={list} className="fc-list" style={{ height: visible.length * ROW_HEIGHT }}>
				{visible.slice(range.start, range.end).map((item, index) => {
					const position = (range.start + index) * ROW_HEIGHT;
					return kind === "albums" ? (
						<AlbumRow key={item.id} album={item as Album} top={position} />
					) : (
						<ArtistRow key={item.id} artist={item as Artist} top={position} />
					);
				})}
			</div>
		</div>
	);
};

export const STYLES = `
.fc-page { padding: 32px 40px 160px; color: #fff; }
.fc-heading { display: flex; align-items: center; gap: 12px 20px; flex-wrap: wrap; }
.fc-heading .fc-btn + .fc-btn { margin-left: -10px; }
.fc-header h1 { font-size: 40px; font-weight: 700; margin: 0; }
.fc-meta { opacity: .6; font-size: 14px; margin-top: 6px; }
.fc-error { color: #ff8080; opacity: 1; }
.fc-text-btn { border: 0; padding: 0; background: none; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
.fc-toolbar { position: sticky; top: 0; z-index: 3; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 16px -12px 0; padding: 12px; background: rgba(16,16,18,.92); backdrop-filter: blur(12px); border-radius: 0 0 8px 8px; }
.fc-tabs { display: flex; gap: 4px; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.08); }
.fc-tab { border: 0; border-radius: 999px; padding: 7px 14px; font: inherit; font-size: 14px; font-weight: 600; color: rgba(255,255,255,.7); background: transparent; cursor: pointer; white-space: nowrap; }
.fc-tab:hover { color: #fff; }
.fc-tab.fc-on { background: rgba(255,255,255,.9); color: #000; }
.fc-count { opacity: .6; font-weight: 500; }
.fc-filter { border: 0; outline: 0; border-radius: 999px; padding: 9px 16px; font: inherit; font-size: 14px; color: #fff; background: rgba(255,255,255,.08); width: 260px; }
.fc-filter:focus { background: rgba(255,255,255,.14); }
.fc-sort { display: flex; align-items: center; gap: 8px; font-size: 14px; opacity: .9; }
.fc-sort select { border: 0; outline: 0; border-radius: 999px; padding: 8px 12px; font: inherit; font-size: 14px; color: #fff; background: rgba(255,255,255,.08); cursor: pointer; }
.fc-sort option { background: #1c1c1f; color: #fff; }
.fc-btn { border: 0; border-radius: 999px; padding: 9px 16px; font: inherit; font-size: 14px; font-weight: 600; color: #fff; background: rgba(255,255,255,.1); cursor: pointer; white-space: nowrap; }
.fc-btn:hover:not(:disabled) { background: rgba(255,255,255,.18); }
.fc-btn:disabled { opacity: .4; cursor: default; }
.fc-icon-btn { padding: 9px 12px; min-width: 36px; }
.fc-spacer { flex: 1; }
.fc-empty { opacity: .6; padding: 40px 0; }
.fc-album-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 52px 80px 72px 110px; align-items: center; gap: 14px; }
.fc-artist-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 120px 110px; align-items: center; gap: 14px; }
.fc-columns { padding: 10px 10px 8px; margin-top: 4px; border-bottom: 1px solid rgba(255,255,255,.1); font-size: 12px; text-transform: uppercase; letter-spacing: .04em; opacity: .55; user-select: none; }
.fc-sortable { cursor: pointer; }
.fc-sortable:hover { opacity: 1; color: #fff; }
.fc-list { position: relative; contain: strict; width: 100%; }
.fc-row { position: absolute; left: 0; right: 0; top: 0; height: ${ROW_HEIGHT}px; padding: 0 10px; border-radius: 6px; cursor: pointer; user-select: none; contain: layout paint; }
.fc-row:hover { background: rgba(255,255,255,.08); }
.fc-image { width: 44px; height: 44px; border-radius: 3px; overflow: hidden; background: rgba(255,255,255,.08); color: rgba(255,255,255,.4); display: flex; align-items: center; justify-content: center; flex: none; }
.fc-image img { width: 100%; height: 100%; object-fit: cover; }
.fc-round { border-radius: 50%; }
.fc-cover { position: relative; width: 44px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
.fc-play { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; border-radius: 3px; background: rgba(0,0,0,.55); color: #fff; font-size: 15px; }
.fc-row:hover .fc-play { display: flex; }
.fc-main { min-width: 0; }
.fc-title, .fc-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fc-title { font-size: 14px; }
.fc-strong { font-weight: 500; }
.fc-version { opacity: .6; }
.fc-sub { font-size: 13px; opacity: .65; margin-top: 2px; }
.fc-badge { display: inline-block; margin-left: 6px; padding: 0 4px; border-radius: 3px; font-size: 10px; font-weight: 700; line-height: 15px; vertical-align: 1px; background: rgba(255,255,255,.18); }
.fc-quality { background: rgba(255,214,0,.2); color: #ffd600; }
.fc-type { margin-left: 8px; font-size: 12px; opacity: .5; }
.fc-cell { font-size: 13px; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.fc-link { color: inherit; text-decoration: none; }
.fc-link:hover { text-decoration: underline; }
.fc-list-toggle { position: fixed; right: 28px; bottom: 120px; z-index: 50; border: 0; border-radius: 999px; padding: 10px 18px; font: inherit; font-size: 14px; font-weight: 600; color: #000; background: rgba(255,255,255,.92); box-shadow: 0 4px 16px rgba(0,0,0,.4); cursor: pointer; }
.fc-list-toggle:hover { background: #fff; }
`;
