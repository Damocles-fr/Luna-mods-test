import React from "react";

import { becauseAlbum, navigate } from "./navigation";
import { BECAUSE_SECTION, setDiscovered, storage, type PageLink } from "./storage";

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

/**
 * One link per album TIDAL's Home has a "Because you listened to" row for, opening TIDAL's own page of it.
 * The rows are picked up from Home as it's shown, so the list follows what TIDAL suggests.
 */
export const BecausePage = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	// The page stays mounted between visits: redraw with the rows seen since
	React.useEffect(() => {
		const timer = setInterval(refresh, 2_000);
		return () => clearInterval(timer);
	}, []);
	const list = rows();
	return (
		<div className="sp-page">
			<header className="sp-header">
				<h1>Because you listened to</h1>
				<div className="sp-meta">TIDAL's suggestions for albums you played, one page per album. Open Home to bring the list up to date.</div>
			</header>
			{list.length === 0 ? (
				<div className="sp-empty">Nothing yet. Open Home once: its “Because you listened to” rows show up here.</div>
			) : (
				<div className="sp-because">
					{list.map((page) => (
						<div key={page.path} className="sp-because-row">
							<a
								className="sp-because-link"
								href={page.path}
								onClick={(event) => {
									event.preventDefault();
									navigate(page.path);
								}}
							>
								<span className="sp-because-kicker">Because you listened to</span> <span className="sp-because-album">{becauseAlbum(page.label) || "an album"}</span>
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
.sp-because { display: flex; flex-direction: column; margin-top: 20px; }
.sp-because-row { display: flex; align-items: center; gap: 16px; padding: 12px 14px; border-radius: 6px; }
.sp-because-row:hover { background: rgba(255,255,255,.08); }
.sp-because-link { flex: 1; min-width: 0; color: inherit; text-decoration: none; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sp-because-link:hover .sp-because-album { text-decoration: underline; }
.sp-because-kicker { opacity: .6; }
.sp-because-album { font-weight: 700; }
.sp-because-seen { font-size: 13px; opacity: .5; white-space: nowrap; }
.sp-because-remove { border: 0; background: transparent; color: inherit; opacity: 0; cursor: pointer; font-size: 14px; padding: 4px 8px; border-radius: 4px; }
.sp-because-row:hover .sp-because-remove { opacity: .5; }
.sp-because-remove:hover { opacity: 1 !important; background: rgba(255,255,255,.1); }
`;
