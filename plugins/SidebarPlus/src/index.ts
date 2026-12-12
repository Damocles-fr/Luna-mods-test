import { Tracer, type LunaUnload } from "@luna/core";
import { StyleTag } from "@luna/lib";
import { Page } from "@luna/ui";
import React from "react";

import { startHistory } from "./history";
import { BECAUSE_STYLES, BecausePage } from "./BecausePage";
import { HISTORY_STYLES, HistoryPage } from "./HistoryPage";
import { followedPath, navigate, watchPages } from "./navigation";
import { startSidebar, type Entry } from "./sidebar";
import { BECAUSE_PAGE, storage } from "./storage";

export { Settings } from "./Settings";

export const { trace, errSignal } = Tracer("[SidebarPlus]");
export const unloads = new Set<LunaUnload>();

new StyleTag("SidebarPlus-pages", unloads, HISTORY_STYLES + BECAUSE_STYLES);

startHistory(unloads);
watchPages(unloads);

const HISTORY_PAGE = "SidebarPlusHistory";
const historyPage = Page.register(HISTORY_PAGE, unloads, React.createElement(HistoryPage));
// Opened by its shortcut (BECAUSE_PATH), like a TIDAL page
Page.register(BECAUSE_PAGE, unloads, React.createElement(BecausePage));

const entries = (): Entry[] => [
	...(storage.history
		? [{ key: "history", label: "History", icon: "history", onClick: () => historyPage.open(), isActive: () => location.search === `?${HISTORY_PAGE}` } as Entry]
		: []),
	...storage.shortcuts
		.filter((shortcut) => shortcut.enabled)
		.map(
			(shortcut): Entry => ({
				key: shortcut.id,
				label: shortcut.label,
				icon: shortcut.icon,
				path: shortcut.path,
				// Related Artists, More Albums by...: of the track playing
				...(shortcut.follow && {
					onClick: async () => navigate(await followedPath(shortcut.path)),
					isActive: () => location.pathname === new URL(shortcut.path, location.origin).pathname,
				}),
			}),
		),
];

startSidebar(unloads, entries);
