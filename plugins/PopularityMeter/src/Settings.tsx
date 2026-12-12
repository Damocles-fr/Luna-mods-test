import { Messager } from "@luna/core";
import { LunaButtonSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

import { copyToClipboard } from "../../../shared/clipboard";
import { diagnose } from "./diagnose";
import { storage, type AlbumCards, type Scale } from "./storage";
import { redraw } from "./update";

type SelectEvent = { target: { value: unknown } };

export const Settings = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	const changed = () => {
		redraw();
		refresh();
	};
	return (
		<>
			<LunaSettings>
				<LunaSwitchSetting
					title="Popularity column in track lists"
					desc="A meter for each track, between Title and Artist (album and EP pages, playlists, favorites…)"
					checked={storage.tracks}
					onChange={(_: unknown, checked?: boolean) => {
						storage.tracks = checked ?? false;
						changed();
					}}
				/>
				<LunaSelectSetting
					title="Meters on album covers"
					desc="A meter under each album, next to its year"
					value={storage.albumCards}
					onChange={(event: SelectEvent) => {
						storage.albumCards = event.target.value as AlbumCards;
						changed();
					}}
				>
					<LunaSelectItem value="artist">On artist pages</LunaSelectItem>
					<LunaSelectItem value="everywhere">Everywhere</LunaSelectItem>
					<LunaSelectItem value="off">Off</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSelectSetting
					title="Scale"
					desc="Relative: on an album page the album's most popular track fills the meter, on an artist page the artist's most popular track or album. Playlists and other lists use TIDAL's score."
					value={storage.scale}
					onChange={(event: SelectEvent) => {
						storage.scale = event.target.value as Scale;
						changed();
					}}
				>
					<LunaSelectItem value="relative">Relative to the album or artist</LunaSelectItem>
					<LunaSelectItem value="tidal">TIDAL's score out of 100</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSwitchSetting
					title="Show the score"
					desc="Writes TIDAL's score (out of 100) next to each meter"
					checked={storage.showNumber}
					onChange={(_: unknown, checked?: boolean) => {
						storage.showNumber = checked ?? false;
						changed();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Diagnostic">
				<LunaButtonSetting
					title="Copy a diagnostic report"
					desc="Open an album page (or an artist page) first. Copies what the plugin sees of the track list, the album covers and their popularity to the clipboard"
					onClick={async () => {
						await copyToClipboard(diagnose());
						Messager.Info("Popularity Meter: diagnostic copied to the clipboard");
					}}
				>
					Copy report
				</LunaButtonSetting>
			</LunaSettings>
		</>
	);
};
