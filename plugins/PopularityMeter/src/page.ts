// TIDAL paths, with or without a slug: /album/123, /album/some-title/123, /artist/456
const idAfter = (kind: string, path: string) => path.match(new RegExp(`/${kind}/(?:[^/?#]+/)?(\\d+)(?:[/?#]|$)`))?.[1];

/** The album or artist whose page is open */
export const currentPage = () => {
	const path = location.pathname;
	return { path, albumId: idAfter("album", path), artistId: idAfter("artist", path) };
};
