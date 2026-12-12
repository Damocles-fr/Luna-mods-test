import { Tracer, type LunaUnload } from "@luna/core";
import { StyleTag } from "@luna/lib";
import { Page } from "@luna/ui";
import React from "react";

import { DISCOGRAPHY_STYLES, DiscographyPage } from "./DiscographyPage";
import { startGridPages } from "./gridPages";
import { layoutPages } from "./pageLayout";
import { startHistory } from "./history";
import { HISTORY_STYLES, HistoryPage } from "./HistoryPage";
import { followedPath, navigate, watchPages } from "./navigation";
import { startSidebar, type Entry } from "./sidebar";
import { DISCOGRAPHY_PAGE, storage } from "./storage";

export { Settings } from "./Settings";

export const { trace, errSignal } = Tracer("[SidebarPlus]");
export const unloads = new Set<LunaUnload>();

new StyleTag("SidebarPlus-pages", unloads, HISTORY_STYLES + DISCOGRAPHY_STYLES);

startHistory(unloads);
watchPages(unloads);
startGridPages(unloads);

const HISTORY_PAGE = "SidebarPlusHistory";
const historyPage = Page.register(HISTORY_PAGE, unloads, React.createElement(HistoryPage));
// Opened by its shortcut (DISCOGRAPHY_PATH), like a TIDAL page
const discographyPage = Page.register(DISCOGRAPHY_PAGE, unloads, React.createElement(DiscographyPage));
layoutPages(unloads, [
	{ name: HISTORY_PAGE, page: historyPage },
	{ name: DISCOGRAPHY_PAGE, page: discographyPage },
]);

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
					onClick: async () => navigate(await followedPath(shortcut.path, shortcut.label)),
					isActive: () => location.pathname === new URL(shortcut.path, location.origin).pathname,
				}),
			}),
		),
];

startSidebar(unloads, entries);
