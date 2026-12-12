import React from "react";

import { completeAlbum, scan, scanHome } from "./because";
import { imageUrl } from "./history";
import { navigate, readBecause } from "./navigation";
import { BECAUSE_PATH, BECAUSE_SECTION, setDiscovered, storage, type PageLink } from "./storage";

const DAY_MS = 86_400_000;

const seenWhen = (at?: number) => {
	if (at === undefined) return "";
	const days = Math.floor((Date.now() - at) / DAY_MS);
	if (days <= 0) return "seen on Home today";
	if (days === 1) return "seen on Home yesterday";
	return `seen on Home ${days} days ago`;
};

/** TIDAL's "Because you listened to <album>" rows seen on Home, newest first */
const rows = (): PageLink[] =>
	[...storage.discovered].filter((page) => BECAUSE_SECTION.test(page.path)).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));

const Cover = ({ page }: { page: PageLink }) => {
	const url = imageUrl(page.cover, 160);
	const [failed, setFailed] = React.useState<string>();
	return url && failed !== url ? (
		<img className="sp-because-cover" src={url} alt="" loading="lazy" onError={() => setFailed(url)} />
	) : (
		<div className="sp-because-cover sp-because-nocover">♪</div>
	);
};

/**
 * One row per album TIDAL's Home has a "Because you listened to" row for, opening TIDAL's own page of it.
 * The rows are picked up from Home as it's shown; Refresh reads all of Home at once.
 */
export const BecausePage = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	// The page stays mounted between visits: redraw with the rows seen since
	React.useEffect(() => {
		const timer = setInterval(refresh, 1_000);
		return () => clearInterval(timer);
	}, []);
	const list = rows();
	// Rows saved before their cover was known
	React.useEffect(() => {
		for (const page of list) if (page.albumId !== undefined && (!page.cover || !page.artist)) void completeAlbum(page);
	}, [list.map((page) => page.path).join()]);

	return (
		<div className="sp-page">
			<header className="sp-header">
				<h1>Because you listened to</h1>
				<div className="sp-meta">
					TIDAL's suggestions for albums you played, one page per album. Rows are added as Home shows them; Refresh reads all of Home now.
				</div>
				<div className="sp-actions">
					<button
						className="sp-btn"
						disabled={scan.running}
						title="Opens Home, scrolls through it to see every “Because you listened to” row, then comes back here"
						onClick={() => {
							void scanHome(navigate, () => navigate(BECAUSE_PATH), readBecause).then(refresh);
							refresh();
						}}
					>
						{scan.running ? "Refreshing…" : "Refresh"}
					</button>
					{scan.message && <span className="sp-scan">{scan.message}</span>}
				</div>
			</header>
			{list.length === 0 ? (
				<div className="sp-empty">Nothing yet. Press Refresh, or open Home: its “Because you listened to” rows show up here.</div>
			) : (
				<div className="sp-because">
					{list.map((page) => (
						<div key={page.path} className="sp-because-row">
							<a
								className="sp-because-link"
								href={page.path}
								title={`Because you listened to ${page.label || "this album"}: TIDAL's suggestions`}
								onClick={(event) => {
									event.preventDefault();
									navigate(page.path);
								}}
							>
								<Cover page={page} />
								<span className="sp-because-text">
									<span className="sp-because-kicker">Because you listened to</span>
									<span className="sp-because-album">{page.label || "an album"}</span>
									{page.artist && <span className="sp-because-artist">{page.artist}</span>}
								</span>
							</a>
							<span className="sp-because-seen">{seenWhen(page.at)}</span>
							<button
								className="sp-because-remove"
								title="Remove from this list (it comes back if TIDAL shows it on Home again)"
								onClick={() => {
									setDiscovered(storage.discovered.filter((other) => other.path !== page.path));
									refresh();
								}}
							>
								✕
							</button>
						</div>
					))}
				</div>
			)}
		</div>
	);
};

export const BECAUSE_STYLES = `
.sp-scan { font-size: 13px; opacity: .6; }
.sp-because { display: flex; flex-direction: column; margin-top: 16px; }
.sp-because-row { display: flex; align-items: center; gap: 16px; padding: 8px 12px; border-radius: 6px; }
.sp-because-row:hover { background: rgba(255,255,255,.08); }
.sp-because-link { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; color: inherit; text-decoration: none; }
.sp-because-cover { width: 56px; height: 56px; flex: none; border-radius: 4px; object-fit: cover; background: rgba(255,255,255,.06); }
.sp-because-nocover { display: flex; align-items: center; justify-content: center; font-size: 22px; opacity: .5; }
.sp-because-text { display: flex; flex-direction: column; min-width: 0; gap: 2px; }
.sp-because-text > span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-because-kicker { font-size: 12px; opacity: .6; }
.sp-because-album { font-size: 16px; font-weight: 700; }
.sp-because-link:hover .sp-because-album { text-decoration: underline; }
.sp-because-artist { font-size: 13px; opacity: .7; }
.sp-because-seen { font-size: 13px; opacity: .5; white-space: nowrap; }
.sp-because-remove { border: 0; background: transparent; color: inherit; opacity: 0; cursor: pointer; font-size: 14px; padding: 4px 8px; border-radius: 4px; }
.sp-because-row:hover .sp-because-remove { opacity: .5; }
.sp-because-remove:hover { opacity: 1 !important; background: rgba(255,255,255,.1); }
`;
