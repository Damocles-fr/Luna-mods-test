import { redux, safeTimeout } from "@luna/lib";

import { unloads } from "./unloads";

const CLOSE = `[data-test="new-now-playing-close"]`;

/** Opens a TIDAL page as TIDAL's own links do, then shrinks Now Playing so the page shows */
export const navigate = (path: string) => {
	const url = new URL(path, location.origin);
	redux.actions["router/PUSH"]({ pathname: url.pathname, search: url.search.replace(/^\?/, ""), replace: false });
	safeTimeout(unloads, () => document.querySelector<HTMLButtonElement>(CLOSE)?.click(), 50);
};
