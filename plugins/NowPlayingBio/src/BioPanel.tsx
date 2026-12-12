import React from "react";

import { onArtistsChange, playingArtists, refreshArtists, type PlayingArtist } from "./artists";
import { artistBio, artistPicture, type BioResult, type Piece } from "./bio";
import { navigate } from "./navigation";
import { storage } from "./storage";

const TEXT_SIZE = { small: 14, normal: 16, large: 18, xlarge: 21 };

const link: React.CSSProperties = { color: "inherit", fontWeight: 600, textDecoration: "none", cursor: "pointer" };

/** A link to a TIDAL page, as TIDAL's own links behave */
const PageLink = ({ path, children, style }: { path: string; children: React.ReactNode; style?: React.CSSProperties }) => (
	<a
		href={path}
		className="npb-link"
		style={{ ...link, ...style }}
		onClick={(event) => {
			event.preventDefault();
			event.stopPropagation();
			navigate(path);
		}}
	>
		{children}
	</a>
);

const Paragraph = ({ pieces }: { pieces: Piece[] }) => (
	<p style={{ margin: "0 0 1em" }}>
		{pieces.map((piece, index) =>
			"br" in piece ? <br key={index} /> : "path" in piece ? <PageLink key={index} path={piece.path}>{piece.text}</PageLink> : <React.Fragment key={index}>{piece.text}</React.Fragment>,
		)}
	</p>
);

const updatedYear = (date?: string) => {
	const year = date ? new Date(date).getFullYear() : NaN;
	return Number.isFinite(year) ? ` · updated in ${year}` : "";
};

/** The picture's size from the settings, kept between 32 and 320 pixels */
const pictureSize = () => Math.min(320, Math.max(32, Math.round(Number(storage.pictureSize) || 112)));

const muted: React.CSSProperties = { opacity: 0.6, fontSize: "0.85em" };

/** The biography of the track playing's artist, where TIDAL shows its credits or lyrics */
export const BioPanel = () => {
	const [artists, setArtists] = React.useState<PlayingArtist[]>(playingArtists);
	const [selected, setSelected] = React.useState<string | undefined>(playingArtists()[0]?.id);
	const [bio, setBio] = React.useState<BioResult | undefined>();
	const [picture, setPicture] = React.useState<string | undefined>();
	const scroller = React.useRef<HTMLDivElement>(null);

	React.useEffect(() => {
		const unsubscribe = onArtistsChange((next) => {
			setArtists(next);
			// Same artist on the next track: keep their biography where it was
			setSelected((id) => (next.some((artist) => artist.id === id) ? id : next[0]?.id));
		});
		refreshArtists();
		return () => void unsubscribe();
	}, []);

	React.useEffect(() => {
		setBio(undefined);
		setPicture(undefined);
		scroller.current?.scrollTo({ top: 0 });
		if (selected === undefined) return;
		let live = true;
		artistBio(selected).then((result) => live && setBio(result));
		if (storage.showPicture) artistPicture(selected, pictureSize()).then((url) => live && setPicture(url));
		return () => void (live = false);
	}, [selected]);

	const artist = artists.find((candidate) => candidate.id === selected);

	return (
		<div ref={scroller} className="npb-scroll" style={{ height: "100%", overflowY: "auto", overscrollBehavior: "contain" }}>
			<div style={{ fontSize: TEXT_SIZE[storage.textSize] ?? 18, lineHeight: 1.6, color: "inherit", fontFamily: "inherit", padding: "16px 28px 8px 0" }}>
				{artist === undefined ? (
					<p style={muted}>Play a track to see its artist's biography.</p>
				) : (
					<>
						{artists.length > 1 && (
							<div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
								{artists.map((candidate) => (
									<button
										key={candidate.id}
										type="button"
										className="npb-chip"
										aria-pressed={candidate.id === selected}
										onClick={() => setSelected(candidate.id)}
									>
										{candidate.name}
									</button>
								))}
							</div>
						)}
						<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20, marginBottom: 24 }}>
							{storage.showPicture && picture && (
								<img src={picture} alt="" onError={() => setPicture(undefined)} style={{ width: pictureSize(), height: pictureSize(), borderRadius: "50%", objectFit: "cover", flex: "none" }} />
							)}
							<PageLink path={`/artist/${artist.id}`} style={{ fontSize: "1.5em", lineHeight: 1.2, fontWeight: 700 }}>
								{artist.name}
							</PageLink>
						</div>
						{bio === undefined && <p style={muted}>Loading the biography…</p>}
						{bio?.status === "none" && (
							<p style={muted}>
								TIDAL has no biography for {artist.name}. <PageLink path={`/artist/${artist.id}`}>Open the artist page</PageLink>
							</p>
						)}
						{bio?.status === "error" && <p style={muted}>The biography didn't load ({bio.message}). Open Bio again to retry.</p>}
						{bio?.status === "ok" && (
							<>
								{bio.paragraphs.map((pieces, index) => (
									<Paragraph key={index} pieces={pieces} />
								))}
								{bio.source && (
									<p style={muted}>
										Source: {bio.source}
										{updatedYear(bio.lastUpdated)}
									</p>
								)}
							</>
						)}
					</>
				)}
			</div>
		</div>
	);
};
