import { StyleTag } from "@luna/lib";
import { Page } from "@luna/ui";
import React from "react";

import { CollectionPage, STYLES } from "./CollectionPage";
import { watchFavorites } from "./favorites";
import { PAGES, startNavigation } from "./navigation";
import { layoutPages } from "./pageLayout";
import { unloads } from "./unloads";

export { Settings } from "./Settings";
export { errSignal, trace, unloads } from "./unloads";

new StyleTag("FastCollection", unloads, STYLES);

const albumsPage = Page.register(PAGES.albums, unloads, React.createElement(CollectionPage, { kind: "albums" }));
const artistsPage = Page.register(PAGES.artists, unloads, React.createElement(CollectionPage, { kind: "artists" }));
layoutPages(unloads, [
	{ name: PAGES.albums, page: albumsPage },
	{ name: PAGES.artists, page: artistsPage },
]);

watchFavorites(unloads);
startNavigation(unloads);
