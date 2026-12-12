import { redux } from "@luna/lib";
import React from "react";

import { imageUrl, navigate, openMenu, playAlbum } from "./actions";
import { ensure, snapshot, subscribe, type Album, type Artist } from "./favorites";
import { kindOfPage, nativeTitleStyle, openGrid, openList } from "./navigation";
import { setAlbumSort, setArtistSort, storage, type AlbumSortBy, type ArtistSortBy, type Kind } from "./storage";
import { lowercaseMiddle } from "./textLine";
import { createViewToggle } from "./viewToggle";

const ROW_HEIGHT = 56;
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

/** Albums opened from an artist's row show that artist's albums */
type ArtistFilter = { id: number; name: string };
let pendingArtist: ArtistFilter | undefined;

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
		// Pages swapped under the list move it without any scroll event
		const timer = setInterval(schedule, 400);
		return () => {
			clearInterval(timer);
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

const Popularity = ({ value }: { value?: number }) =>
	value === undefined ? (
		<span className="fc-cell" />
	) : (
		<span className="fc-cell fc-pop" title={`Popularity ${value} / 100`}>
			<span className="fc-pop-bar" style={{ width: `${Math.max(4, Math.min(100, value))}%` }} />
		</span>
	);

const QUALITY: [string, string][] = [
	["DOLBY_ATMOS", "Atmos"],
	["HIRES_LOSSLESS", "Max"],
];
/** Max first, then lossless, then the rest; Dolby Atmos before stereo */
const qualityRank = (album: Album) =>
	(album.tags?.includes("HIRES_LOSSLESS") ? 4 : album.tags?.includes("LOSSLESS") ? 2 : 0) + (album.tags?.includes("DOLBY_ATMOS") ? 1 : 0);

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
				{album.type && album.type !== "ALBUM" && <span className="fc-type">{album.type === "SINGLE" ? "Single" : album.type}</span>}
			</div>
		</div>
		<Popularity value={album.popularity} />
		<span className="fc-cell" title={album.released}>
			{yearOf(album.released)}
		</span>
		<span className="fc-cell fc-text">
			{album.artists.map((artist, index) => (
				<React.Fragment key={`${artist.id}-${index}`}>
					{index > 0 && ", "}
					<Link path={`/artist/${artist.id}`}>{artist.name}</Link>
				</React.Fragment>
			))}
		</span>
		<span className="fc-cell fc-c-small">{album.tracks ?? ""}</span>
		<span className="fc-cell fc-c-small">{formatDuration(album.duration)}</span>
		<span className="fc-cell fc-c-label" title={album.label}>
			{album.label ?? ""}
		</span>
		<span className="fc-cell">{formatAdded(album.added)}</span>
		<span className="fc-cell fc-c-quality">
			{QUALITY.filter(([tag]) => album.tags?.includes(tag)).map(([tag, label]) => (
				<span key={tag} className="fc-badge fc-quality">
					{label}
				</span>
			))}
		</span>
	</div>
);

type ArtistStats = { count: number; latest?: Album };

const ArtistRow = ({ artist, top, stats }: { artist: Artist; top: number; stats?: ArtistStats }) => (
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
		<Popularity value={artist.popularity} />
		<span className="fc-cell">
			{(stats?.count ?? 0) > 0 && (
				<a
					className="fc-link"
					href="#"
					title="Show these albums in your favorite albums"
					onClick={(event) => {
						event.preventDefault();
						event.stopPropagation();
						pendingArtist = { id: artist.id, name: artist.name };
						openList("albums");
					}}
				>
					{stats!.count} {stats!.count === 1 ? "album" : "albums"}
				</a>
			)}
		</span>
		<span className="fc-cell fc-text fc-c-label">{artist.roles?.join(", ") ?? ""}</span>
		<span className="fc-cell fc-text">
			{stats?.latest && (
				<>
					<Link path={`/album/${stats.latest.id}`}>{stats.latest.title}</Link>
					{stats.latest.released && <span className="fc-version"> · {yearOf(stats.latest.released)}</span>}
				</>
			)}
		</span>
		<span className="fc-cell">{formatAdded(artist.added)}</span>
	</div>
);

type Column<T extends string> = { label: string; by?: T; className?: string };

const ALBUM_SORTS: { by: AlbumSortBy; label: string; desc: boolean }[] = [
	{ by: "added", label: "Added", desc: true },
	{ by: "title", label: "Title", desc: false },
	{ by: "artist", label: "Artist", desc: false },
	{ by: "label", label: "Label", desc: false },
	{ by: "released", label: "Release date", desc: true },
	{ by: "popularity", label: "Popularity", desc: true },
	{ by: "length", label: "Length", desc: true },
	{ by: "tracks", label: "Tracks", desc: true },
	{ by: "quality", label: "Quality", desc: true },
	{ by: "random", label: "Random", desc: false },
];
const ARTIST_SORTS: { by: ArtistSortBy; label: string; desc: boolean }[] = [
	{ by: "added", label: "Added", desc: true },
	{ by: "name", label: "Name", desc: false },
	{ by: "popularity", label: "Popularity", desc: true },
	{ by: "albums", label: "Your albums", desc: true },
	{ by: "latest", label: "Latest album", desc: true },
	{ by: "random", label: "Random", desc: false },
];
const ALBUM_COLUMNS: Column<AlbumSortBy>[] = [
	{ label: "" },
	{ label: "Title", by: "title" },
	{ label: "Popularity", by: "popularity" },
	{ label: "Year", by: "released" },
	{ label: "Artist", by: "artist" },
	{ label: "Tracks", by: "tracks", className: "fc-c-small" },
	{ label: "Length", by: "length", className: "fc-c-small" },
	{ label: "Label", by: "label", className: "fc-c-label" },
	{ label: "Added", by: "added" },
	{ label: "Quality", by: "quality", className: "fc-c-quality" },
];
const ARTIST_COLUMNS: Column<ArtistSortBy>[] = [
	{ label: "" },
	{ label: "Name", by: "name" },
	{ label: "Popularity", by: "popularity" },
	{ label: "Albums", by: "albums" },
	{ label: "Credited as", className: "fc-c-label" },
	{ label: "Latest of your albums", by: "latest" },
	{ label: "Added", by: "added" },
];

const TYPES: { value: string; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "ALBUM", label: "Albums" },
	{ value: "EP", label: "EPs" },
	{ value: "SINGLE", label: "Singles" },
];

/** Same order for the same seed, a new one each time Random is picked */
const shuffleKey = (id: number, seed: number) => {
	let hash = (id ^ seed) >>> 0;
	hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
	hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
	return (hash ^ (hash >>> 16)) >>> 0;
};

const compareAlbums = (by: AlbumSortBy, seed: number) => {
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
		case "tracks":
			return (a: Album, b: Album) => (a.tracks ?? 0) - (b.tracks ?? 0) || (a.duration ?? 0) - (b.duration ?? 0);
		case "label":
			// Albums without a label last
			return (a: Album, b: Album) => (a.label ? 0 : 1) - (b.label ? 0 : 1) || collator.compare(a.label ?? "", b.label ?? "") || byArtist(a, b);
		case "quality":
			return (a: Album, b: Album) => qualityRank(a) - qualityRank(b) || b.added - a.added;
		case "random":
			return (a: Album, b: Album) => shuffleKey(a.id, seed) - shuffleKey(b.id, seed);
		default:
			return (a: Album, b: Album) => a.added - b.added;
	}
};
const compareArtists = (by: ArtistSortBy, seed: number, stats: Map<number, ArtistStats>) => {
	switch (by) {
		case "name":
			return (a: Artist, b: Artist) => collator.compare(a.name, b.name);
		case "popularity":
			return (a: Artist, b: Artist) => (a.popularity ?? 0) - (b.popularity ?? 0) || collator.compare(a.name, b.name);
		case "albums":
			return (a: Artist, b: Artist) => (stats.get(a.id)?.count ?? 0) - (stats.get(b.id)?.count ?? 0) || collator.compare(b.name, a.name);
		case "latest":
			return (a: Artist, b: Artist) =>
				(stats.get(a.id)?.latest?.released ?? "").localeCompare(stats.get(b.id)?.latest?.released ?? "") || collator.compare(b.name, a.name);
		case "random":
			return (a: Artist, b: Artist) => shuffleKey(a.id, seed) - shuffleKey(b.id, seed);
		default:
			return (a: Artist, b: Artist) => a.added - b.added;
	}
};

const searchText = (item: Album | Artist) =>
	"title" in item
		? fold(`${item.title} ${item.version ?? ""} ${item.artists.map((artist) => artist.name).join(" ")} ${yearOf(item.released)}`)
		: fold(item.name);

/** The List / Grid switch, the same element as on TIDAL's page */
const ViewToggle = ({ kind }: { kind: Kind }) => {
	const slot = React.useRef<HTMLSpanElement>(null);
	React.useLayoutEffect(() => {
		const toggle = createViewToggle("list", () => openGrid(kind));
		slot.current?.append(toggle);
		return () => toggle.remove();
	}, [kind]);
	return <span ref={slot} style={{ display: "inline-flex", flex: "none" }} />;
};

const RefreshIcon = ({ loading, onClick }: { loading: boolean; onClick: () => void }) => (
	<span
		role="button"
		tabIndex={0}
		className={loading ? "fc-refresh fc-spinning" : "fc-refresh"}
		onClick={() => !loading && onClick()}
		onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && !loading && onClick()}
		title={loading ? "Loading…" : "Load the list from TIDAL again"}
		aria-label="Refresh"
		style={{
			display: "inline-flex",
			alignItems: "center",
			justifyContent: "center",
			width: "22px",
			height: "22px",
			margin: "0 0 0 6px",
			padding: 0,
			borderRadius: "50%",
			verticalAlign: "middle",
			cursor: "pointer",
		}}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true" style={{ display: "block", position: "static", margin: 0, width: "14px", height: "14px" }}>
			<path
				d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"
				fill="none"
				stroke="currentColor"
				strokeWidth="2.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	</span>
);

/** Two crossing arrows, drawn like the switch's icons */
const ShuffleIcon = () => (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path
			d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
		/>
	</svg>
);

export const CollectionPage = ({ kind }: { kind: Kind }) => {
	const loaded = useFavorites(kind);
	// Artists show how many of their albums are in the favorites
	const albumsLoaded = useFavorites("albums");
	const [query, setQuery] = React.useState("");
	const [artistFilter, setArtistFilter] = React.useState<ArtistFilter>();
	const [seed, setSeed] = React.useState(() => Math.floor(Math.random() * 2 ** 31));
	const [albumSort, saveAlbumSort] = useStorage(() => ({ ...storage.albumSort }));
	const [artistSort, saveArtistSort] = useStorage(() => ({ ...storage.artistSort }));
	const [albumType, saveAlbumType] = useStorage(() => String(storage.albumType));
	const top = React.useRef<HTMLDivElement>(null);
	const title = React.useRef<HTMLHeadingElement>(null);
	const list = React.useRef<HTMLDivElement>(null);

	// Load when opened, and again when it's opened later (the page stays mounted between visits)
	React.useEffect(() => {
		const opened = () => {
			// Opens at the top, like TIDAL's pages (the block that scrolls is shared by all pages)
			const main = top.current?.closest("main");
			if (main && main.scrollTop > 0) main.scrollTop = 0;
			ensure(kind);
			if (kind === "artists") ensure("albums");
			if (kind === "albums" && pendingArtist !== undefined) {
				setArtistFilter(pendingArtist);
				setQuery("");
				saveAlbumType("all", (value) => (storage.albumType = value));
				pendingArtist = undefined;
			}
			// The title in TIDAL's own style, when its page was seen
			if (title.current && nativeTitleStyle.fontFamily)
				Object.assign(title.current.style, {
					fontFamily: nativeTitleStyle.fontFamily,
					fontWeight: nativeTitleStyle.fontWeight,
					letterSpacing: nativeTitleStyle.letterSpacing,
					fontSize: nativeTitleStyle.fontSize,
				});
		};
		opened();
		const unloads = new Set<() => void>();
		redux.intercept("router/NAVIGATED", unloads, ({ search }) => {
			if (kindOfPage(search) === kind) opened();
		});
		return () => unloads.forEach((unload) => unload());
	}, [kind]);

	const sort = kind === "albums" ? albumSort : artistSort;
	const items = loaded.items as (Album | Artist)[];

	const indexed = React.useMemo(() => items.map((item) => ({ item, text: searchText(item) })), [items]);

	// Each artist's favorite albums: how many, and the latest released
	const artistStats = React.useMemo(() => {
		const stats = new Map<number, ArtistStats>();
		if (kind === "artists")
			for (const album of albumsLoaded.items)
				for (const artist of album.artists) {
					const known = stats.get(artist.id) ?? { count: 0 };
					known.count++;
					if (!known.latest || (album.released ?? "") > (known.latest.released ?? "")) known.latest = album;
					stats.set(artist.id, known);
				}
		return stats;
	}, [kind, albumsLoaded.items]);

	const typeCounts = React.useMemo(() => {
		const counts: Record<string, number> = { all: items.length };
		if (kind === "albums") for (const item of items as Album[]) counts[item.type ?? "ALBUM"] = (counts[item.type ?? "ALBUM"] ?? 0) + 1;
		return counts;
	}, [items, kind]);

	const visible = React.useMemo(() => {
		const words = fold(query).split(/\s+/).filter(Boolean);
		let shown = indexed.filter(({ text }) => words.every((word) => text.includes(word))).map(({ item }) => item);
		if (kind === "albums" && artistFilter) shown = shown.filter((item) => (item as Album).artists.some((artist) => artist.id === artistFilter.id));
		if (kind === "albums" && albumType !== "all") shown = shown.filter((item) => ((item as Album).type ?? "ALBUM") === albumType);
		const compare = kind === "albums" ? compareAlbums(albumSort.by, seed) : compareArtists(artistSort.by, seed, artistStats);
		shown.sort(compare as (a: Album | Artist, b: Album | Artist) => number);
		if (sort.desc) shown.reverse();
		return shown;
	}, [indexed, query, kind, albumType, albumSort, artistSort, sort.desc, seed, artistStats, artistFilter]);

	// Back to the top of the list when it's sorted or filtered again
	React.useEffect(() => {
		const element = top.current;
		if (element && element.getBoundingClientRect().top < 0) element.scrollIntoView({ block: "start" });
	}, [query, albumType, albumSort, artistSort, seed, artistFilter]);

	const range = useVisibleRange(list, visible.length);

	// The count next to the title is centered on the title's lowercase letters (fonts can load late: checked again)
	const meta = React.useRef<HTMLSpanElement>(null);
	React.useEffect(() => {
		const align = () => {
			const element = meta.current;
			if (!element || !title.current || element.getBoundingClientRect().height === 0) return;
			const target = lowercaseMiddle(title.current);
			const current = lowercaseMiddle(element);
			if (target === undefined || current === undefined) return;
			const top = (parseFloat(element.style.top) || 0) + target - current;
			if (Math.abs(top - (parseFloat(element.style.top) || 0)) > 0.3) element.style.top = `${Math.round(top * 2) / 2}px`;
		};
		align();
		const timer = setInterval(align, 1_000);
		return () => clearInterval(timer);
	}, []);

	const sorts = kind === "albums" ? ALBUM_SORTS : ARTIST_SORTS;
	const setSort = (by: string, desc?: boolean) => {
		// Random again: a new order
		if (by === "random") setSeed(Math.floor(Math.random() * 2 ** 31));
		const nextDesc = by === "random" ? false : (desc ?? (sort.by === by ? !sort.desc : (sorts.find((option) => option.by === by)?.desc ?? false)));
		if (kind === "albums") saveAlbumSort({ by: by as AlbumSortBy, desc: nextDesc }, (value) => setAlbumSort(value.by, value.desc));
		else saveArtistSort({ by: by as ArtistSortBy, desc: nextDesc }, (value) => setArtistSort(value.by, value.desc));
	};

	const noun = kind === "albums" ? "albums" : "artists";
	const total = loaded.items.length;
	const columns = (kind === "albums" ? ALBUM_COLUMNS : ARTIST_COLUMNS) as Column<string>[];

	return (
		<div className="fc-page" ref={top}>
			<header className="fc-header" style={{ display: "flex", alignItems: "baseline", gap: "14px", minHeight: "34px", margin: 0, padding: 0 }}>
				<h1 ref={title} style={{ margin: 0, padding: 0, flex: "0 0 auto", width: "auto", minWidth: 0 }}>
					{kind === "albums" ? "Albums" : "Artists"}
				</h1>
				<span className="fc-meta" ref={meta}>
					{visible.length !== total ? `${number.format(visible.length)} of ${number.format(total)} ${noun}` : `${number.format(total)} ${noun}`}
					<RefreshIcon loading={loaded.loading} onClick={() => ensure(kind, true)} />
					{loaded.error && (
						<span className="fc-error">
							{" "}
							Couldn't load ({loaded.error}).{" "}
							<button className="fc-text-btn" onClick={() => ensure(kind, true)}>
								Retry
							</button>
						</span>
					)}
				</span>
				<span style={{ flex: "1 1 auto" }} />
				<span style={{ alignSelf: "center", display: "flex" }}>
					<ViewToggle kind={kind} />
				</span>
			</header>

			<div className="fc-toolbar">
				<input
					className="fc-filter"
					placeholder={kind === "albums" ? "Filter by title, artist or year" : "Filter by name"}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Escape") setQuery("");
					}}
				/>
				{artistFilter && (
					<button className="fc-btn fc-chip" onClick={() => setArtistFilter(undefined)} title="Show all albums">
						{artistFilter.name} <span aria-hidden="true">✕</span>
					</button>
				)}
				{kind === "albums" && (
					<div className="fc-tabs">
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
				<button
					className={sort.by === "random" ? "fc-btn fc-random fc-btn-on" : "fc-btn fc-random"}
					onClick={() => setSort("random")}
					title={sort.by === "random" ? "Shuffle again (click a column title to sort again)" : "Random order"}
				>
					<ShuffleIcon />
					<span>Random</span>
				</button>
			</div>

			<div className={`fc-columns ${kind === "albums" ? "fc-album-row" : "fc-artist-row"}`}>
				{columns.map((column, index) => (
					<span
						key={index}
						className={`${column.by ? "fc-col fc-sortable" : "fc-col"}${column.className ? ` ${column.className}` : ""}`}
						onClick={() => column.by && setSort(column.by)}
					>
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
						<ArtistRow key={item.id} artist={item as Artist} top={position} stats={artistStats.get(item.id)} />
					);
				})}
			</div>
		</div>
	);
};

// Colors are see-through whites over whatever is behind (TIDAL's background or a theme's), text keeps the page's color
export const STYLES = `
.fc-page { padding: 16px 40px 160px; color: inherit; }
.fc-header h1 { font-size: 25px; font-weight: 700; line-height: 32px; white-space: nowrap; }
.fc-meta { display: inline-flex; align-items: center; flex-wrap: wrap; opacity: .6; font-size: 14px; white-space: nowrap; position: relative; }
.fc-refresh { opacity: .7; }
.fc-refresh:hover, .fc-refresh:focus-visible { opacity: 1; background: rgba(255,255,255,.12); outline: none; }
.fc-spinning svg { animation: fc-spin 1s linear infinite; }
@keyframes fc-spin { to { transform: rotate(360deg); } }
.fc-error { color: #ff8080; }
.fc-text-btn { border: 0; padding: 0; background: none; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; }
.fc-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 14px 0 0; padding: 0; background: transparent; }
.fc-tabs { display: flex; gap: 4px; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.08); }
.fc-tab { border: 0; border-radius: 999px; padding: 7px 14px; font: inherit; font-size: 14px; font-weight: 600; color: inherit; opacity: .7; background: transparent; cursor: pointer; white-space: nowrap; }
.fc-tab:hover { opacity: 1; }
.fc-tab.fc-on { background: rgba(255,255,255,.16); opacity: 1; }
.fc-count { opacity: .6; font-weight: 500; }
.fc-filter { box-sizing: border-box; height: 40px; border: 0; outline: 0; border-radius: 999px; padding: 0 18px; font: inherit; font-size: 14px; color: inherit; background: rgba(255,255,255,.08); width: 320px; }
.fc-filter:focus { background: rgba(255,255,255,.14); }
.fc-filter::placeholder { color: inherit; opacity: .5; }
.fc-btn { border: 0; border-radius: 999px; padding: 9px 16px; font: inherit; font-size: 14px; font-weight: 600; color: inherit; background: rgba(255,255,255,.08); cursor: pointer; white-space: nowrap; }
.fc-btn:hover:not(:disabled) { background: rgba(255,255,255,.16); }
.fc-chip { background: rgba(255,255,255,.16); padding: 8px 14px; }
.fc-chip span { opacity: .6; margin-left: 4px; }
.fc-icon-btn { padding: 8px 12px; min-width: 36px; }
.fc-empty { opacity: .6; padding: 40px 0; }
.fc-page { container-type: inline-size; }
.fc-album-row { display: grid; grid-template-columns: 44px minmax(0, 1.76fr) 92px 44px minmax(0, 1.5fr) 52px 64px minmax(0, 1.64fr) 100px 64px; align-items: center; gap: 14px; }
.fc-artist-row { display: grid; grid-template-columns: 44px minmax(0, 1.2fr) 92px 96px minmax(0, 2.15fr) minmax(0, 0.95fr) 100px; align-items: center; gap: 14px; }
@container (max-width: 1100px) {
	.fc-album-row { grid-template-columns: 44px minmax(0, 1.8fr) 92px 44px minmax(0, 1.4fr) 52px 64px 100px 64px; }
	.fc-artist-row { grid-template-columns: 44px minmax(0, 1.2fr) 92px 96px minmax(0, 1fr) 100px; }
	.fc-c-label { display: none !important; }
}
@container (max-width: 850px) {
	.fc-album-row { grid-template-columns: 44px minmax(0, 2fr) 92px 44px minmax(0, 1.4fr) 100px; }
	.fc-c-label, .fc-c-quality, .fc-c-small { display: none !important; }
}
.fc-btn-on { background: rgba(255,255,255,.2); }
.fc-random { display: inline-flex; align-items: center; gap: 9px; height: 40px; padding: 0 18px 0 15px; line-height: 1; }
.fc-random svg { display: block; flex: none; width: 18px; height: 18px; opacity: .85; }
.fc-columns { padding: 10px 10px 8px; margin-top: 16px; border-bottom: 1px solid rgba(255,255,255,.1); font-size: 12px; text-transform: uppercase; letter-spacing: .04em; opacity: .55; user-select: none; }
.fc-col { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fc-sortable { cursor: pointer; }
.fc-sortable:hover { opacity: 1; }
.fc-list { position: relative; contain: strict; width: 100%; }
.fc-row { position: absolute; left: 0; right: 0; top: 0; height: ${ROW_HEIGHT}px; padding: 0 10px; border-radius: 6px; cursor: pointer; user-select: none; contain: layout paint; }
.fc-row:hover { background: rgba(255,255,255,.08); }
.fc-image { width: 44px; height: 44px; border-radius: 3px; overflow: hidden; background: rgba(255,255,255,.08); display: flex; align-items: center; justify-content: center; flex: none; }
.fc-image > span { opacity: .4; }
.fc-image img { width: 100%; height: 100%; object-fit: cover; }
.fc-round { border-radius: 50%; }
.fc-cover { position: relative; width: 44px; height: 44px; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
.fc-play { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; border-radius: 3px; background: rgba(0,0,0,.55); color: #fff; font-size: 15px; }
.fc-row:hover .fc-play { display: flex; }
.fc-main { min-width: 0; }
.fc-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fc-title { font-size: 14px; }
.fc-strong { font-weight: 500; }
.fc-version { opacity: .6; }
.fc-badge { display: inline-block; margin-left: 6px; padding: 0 4px; border-radius: 3px; font-size: 10px; font-weight: 700; line-height: 15px; vertical-align: 1px; background: rgba(255,255,255,.18); }
.fc-quality { background: rgba(255,214,0,.2); color: #ffd600; }
.fc-type { margin-left: 8px; font-size: 12px; opacity: .5; }
.fc-cell.fc-text { opacity: .8; }
.fc-text .fc-version { opacity: .8; }
.fc-c-quality .fc-badge:first-child { margin-left: 0; }
.fc-cell.fc-c-quality { opacity: 1; }
.fc-cell { font-size: 13px; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.fc-pop { height: 4px; border-radius: 2px; background: rgba(255,255,255,.12); }
.fc-pop-bar { display: block; height: 100%; border-radius: 2px; background: currentColor; }
.fc-link { color: inherit; text-decoration: none; }
.fc-link:hover { text-decoration: underline; }
.fc-view-toggle .fc-view:hover { opacity: 1 !important; }
`;
