import { redux } from "@luna/lib";
import React from "react";

import { clearHistory, history, imageUrl, playAll, playNow, removePlay, sessionStart, type Played } from "./history";
import { navigate } from "./navigation";

type Scope = "session" | "all";

const formatDuration = (seconds?: number) => {
	if (seconds === undefined || !Number.isFinite(seconds)) return "";
	seconds = Math.round(seconds);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const formatTime = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

const startOfDay = (at: number) => new Date(at).setHours(0, 0, 0, 0);
const DAY_MS = 86_400_000;
const formatDay = (at: number) => {
	const day = startOfDay(at);
	const today = startOfDay(Date.now());
	if (day === today) return "Today";
	if (day === today - DAY_MS) return "Yesterday";
	return new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

/** Track playing now, to mark it in the list */
const usePlayingId = () =>
	React.useSyncExternalStore(redux.store.subscribe, () => String(redux.store.getState().playbackControls?.playbackContext?.actualProductId ?? ""));

const useHistory = () => {
	React.useSyncExternalStore(history.subscribe, () => history.version);
	return history.plays;
};

const Link = ({ path, children }: { path?: string; children: React.ReactNode }) =>
	path ? (
		<a
			className="sp-link"
			href={path}
			onClick={(event) => {
				event.preventDefault();
				event.stopPropagation();
				navigate(path);
			}}
		>
			{children}
		</a>
	) : (
		<>{children}</>
	);

const Row = ({ played, playing }: { played: Played; playing: boolean }) => {
	const cover = imageUrl(played.image, 80);
	return (
		<div
			className={`sp-row${playing ? " sp-playing" : ""}`}
			// Lets other plugins (Middle Click Queue...) find the track
			data-track-id={played.kind === "track" ? played.id : undefined}
			data-video-id={played.kind === "video" ? played.id : undefined}
			onDoubleClick={() => playNow(played)}
			title="Double-click to play"
		>
			<span className="sp-time">{formatTime(played.at)}</span>
			<button className="sp-cover" onClick={() => playNow(played)} title="Play">
				{cover ? <img src={cover} loading="lazy" alt="" /> : <span>♪</span>}
				<span className="sp-play">▶</span>
			</button>
			<div className="sp-main">
				<div className="sp-title">{played.title}</div>
				<div className="sp-sub">
					{played.artists.map((artist, index) => (
						<React.Fragment key={`${artist.id}-${index}`}>
							{index > 0 && ", "}
							<Link path={artist.id !== undefined ? `/artist/${artist.id}` : undefined}>{artist.name}</Link>
						</React.Fragment>
					))}
				</div>
			</div>
			<div className="sp-album">
				<Link path={played.album?.id !== undefined ? `/album/${played.album.id}` : undefined}>{played.album?.title ?? ""}</Link>
			</div>
			<span className="sp-duration">{formatDuration(played.duration)}</span>
			<button
				className="sp-remove"
				onClick={(event) => {
					event.stopPropagation();
					void removePlay(played);
				}}
				onDoubleClick={(event) => event.stopPropagation()}
				title="Remove from the history"
				aria-label="Remove from the history"
				style={{ position: "static" }}
			>
				<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" style={{ display: "block", position: "static", margin: 0, width: "12px", height: "12px" }}>
					<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
				</svg>
			</button>
		</div>
	);
};

const MAX_ROWS = 500;

export const HistoryPage = () => {
	const plays = useHistory();
	const playingId = usePlayingId();
	const [scope, setScope] = React.useState<Scope>("session");
	const [filter, setFilter] = React.useState("");
	const [confirmClear, setConfirmClear] = React.useState(false);
	const [rowsShown, setRowsShown] = React.useState(MAX_ROWS);

	const sessionCount = React.useMemo(() => plays.filter((played) => played.at >= sessionStart).length, [plays, history.version]);
	const visible = React.useMemo(() => {
		const query = filter.trim().toLowerCase();
		const list = plays
			.filter((played) => scope === "all" || played.at >= sessionStart)
			.filter(
				(played) =>
					query === "" ||
					`${played.title} ${played.artists.map((artist) => artist.name).join(" ")} ${played.album?.title ?? ""}`.toLowerCase().includes(query),
			);
		return list.slice().reverse();
	}, [plays, history.version, scope, filter]);

	const groups = React.useMemo(() => {
		const byDay: { day: string; plays: Played[] }[] = [];
		for (const played of visible.slice(0, rowsShown)) {
			const day = formatDay(played.at);
			if (byDay.at(-1)?.day !== day) byDay.push({ day, plays: [] });
			byDay.at(-1)!.plays.push(played);
		}
		return byDay;
	}, [visible, rowsShown]);

	return (
		<div className="sp-page">
			<header className="sp-header">
				<h1>History</h1>
				<div className="sp-meta">
					{sessionCount} {sessionCount === 1 ? "track" : "tracks"} this session · {plays.length} in total
				</div>
				<div className="sp-actions">
					<div className="sp-tabs" role="tablist">
						<button
							role="tab"
							aria-selected={scope === "session"}
							className={scope === "session" ? "sp-tab sp-on" : "sp-tab"}
							onClick={() => {
								setScope("session");
								setConfirmClear(false);
							}}
						>
							This session
						</button>
						<button
							role="tab"
							aria-selected={scope === "all"}
							className={scope === "all" ? "sp-tab sp-on" : "sp-tab"}
							onClick={() => {
								setScope("all");
								setConfirmClear(false);
							}}
						>
							All
						</button>
					</div>
					<input className="sp-filter" placeholder="Filter" value={filter} onChange={(event) => setFilter(event.target.value)} />
					<button className="sp-btn sp-primary" disabled={visible.length === 0} onClick={() => playAll(visible)} title="Plays the tracks shown, newest first (100 at most)">
						▶ Play all
					</button>
					<button
						className="sp-btn"
						disabled={scope === "all" ? plays.length === 0 : sessionCount === 0}
						onClick={() => {
							if (!confirmClear) return setConfirmClear(true);
							setConfirmClear(false);
							clearHistory(scope);
						}}
						onBlur={() => setConfirmClear(false)}
						title={scope === "all" ? "Clears every play" : "Clears this session's plays, earlier ones stay in All"}
					>
						{confirmClear ? (scope === "all" ? "Click again to clear all plays" : "Click again to clear this session") : scope === "all" ? "Clear all" : "Clear this session"}
					</button>
				</div>
			</header>

			{visible.length === 0 ? (
				<div className="sp-empty">
					{plays.length === 0
						? "Nothing yet. Tracks show up here once they've played a few seconds."
						: filter
							? "No track matches this filter."
							: "Nothing played this session yet. See All for earlier plays."}
				</div>
			) : (
				groups.map((group) => (
					<section key={group.day + group.plays[0].at} className="sp-day">
						<h2>{group.day}</h2>
						{group.plays.map((played) => (
							<Row key={`${played.id}-${played.at}`} played={played} playing={String(played.id) === playingId} />
						))}
					</section>
				))
			)}
			{visible.length > rowsShown && (
				<button className="sp-btn sp-more" onClick={() => setRowsShown(rowsShown + MAX_ROWS)}>
					Show more ({visible.length - rowsShown} left)
				</button>
			)}
		</div>
	);
};

export const HISTORY_STYLES = `
.sp-page { padding: 16px 40px 160px; color: #fff; }
.sp-header h1 { font-size: 40px; line-height: 1.15; font-weight: 700; margin: 0 0 6px; }
.sp-meta { opacity: .6; font-size: 14px; }
.sp-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 20px 0 12px; }
.sp-tabs { display: flex; gap: 4px; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.08); }
.sp-tab { border: 0; border-radius: 999px; padding: 7px 16px; font: inherit; font-size: 14px; font-weight: 600; color: rgba(255,255,255,.7); background: transparent; cursor: pointer; }
.sp-tab.sp-on { background: rgba(255,255,255,.9); color: #000; }
.sp-filter { border: 0; outline: 0; border-radius: 999px; padding: 9px 16px; font: inherit; font-size: 14px; color: #fff; background: rgba(255,255,255,.08); width: 200px; }
.sp-btn { border: 0; border-radius: 999px; padding: 9px 18px; font: inherit; font-size: 14px; font-weight: 600; color: #fff; background: rgba(255,255,255,.1); cursor: pointer; }
.sp-btn:hover:not(:disabled) { background: rgba(255,255,255,.18); }
.sp-btn:disabled { opacity: .4; cursor: default; }
.sp-primary { background: #fff; color: #000; }
.sp-primary:hover:not(:disabled) { background: #ddd; }
.sp-more { margin-top: 16px; }
.sp-empty { opacity: .6; padding: 40px 0; }
.sp-day h2 { font-size: 16px; font-weight: 600; opacity: .8; margin: 24px 0 6px; text-transform: capitalize; }
.sp-row { display: grid; grid-template-columns: 64px 40px minmax(0, 3fr) minmax(0, 2fr) 56px 24px; align-items: center; gap: 12px; padding: 6px 10px; border-radius: 6px; user-select: none; }
.sp-row:hover { background: rgba(255,255,255,.08); }
.sp-time, .sp-duration { font-size: 13px; white-space: nowrap; opacity: .55; font-variant-numeric: tabular-nums; }
.sp-duration { text-align: right; }
.sp-cover { position: relative; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 3px; overflow: hidden; background: rgba(255,255,255,.08); color: rgba(255,255,255,.4); cursor: pointer; display: flex; align-items: center; justify-content: center; }
.sp-cover img { width: 100%; height: 100%; object-fit: cover; }
.sp-play { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,.55); color: #fff; font-size: 14px; }
.sp-row:hover .sp-play { display: flex; }
.sp-remove { display: flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; margin: 0; border: 0; border-radius: 50%; background: transparent; color: #fff; opacity: .25; cursor: pointer; }
.sp-row:hover .sp-remove { opacity: .6; }
.sp-row .sp-remove:hover { opacity: 1; background: rgba(255,255,255,.12); }
.sp-main { min-width: 0; }
.sp-title, .sp-sub, .sp-album { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-title { font-size: 14px; font-weight: 500; }
.sp-playing .sp-title { color: var(--wave-color-solid-accent-fill, #33ffee); }
.sp-sub, .sp-album { font-size: 13px; opacity: .65; }
.sp-link { color: inherit; text-decoration: none; }
.sp-link:hover { text-decoration: underline; }
`;
