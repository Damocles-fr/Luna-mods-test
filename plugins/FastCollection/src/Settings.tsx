import { Messager } from "@luna/core";
import { LunaButtonSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

import { copyToClipboard } from "../../../shared/clipboard";
import { updateCollectionLinks } from "./collectionLinks";
import { diagnose } from "./diagnose";
import { settingsChanged } from "./navigation";
import { setListMode, storage, type Kind } from "./storage";

export const Settings = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	const setList = (kind: Kind) => (_: unknown, checked?: boolean) => {
		setListMode(kind, checked ?? false);
		settingsChanged();
		refresh();
	};

	return (
		<>
			<LunaSettings
				title="Views"
				desc="Collection pages opened as a fast list instead of TIDAL's grid. The List / Grid switch next to the pages' titles changes these too."
			>
				<LunaSwitchSetting title="Albums as a list" checked={storage.albumsList} onChange={setList("albums")} />
				<LunaSwitchSetting title="Artists as a list" checked={storage.artistsList} onChange={setList("artists")} />
				<LunaSwitchSetting
					title="Compact TIDAL's grid"
					desc="TIDAL's grid pages get the list's margins, and their title, switch, filter and first row sit where the list has them, so switching views moves nothing"
					checked={storage.compactGrid}
					onChange={(_: unknown, checked?: boolean) => {
						storage.compactGrid = checked ?? false;
						settingsChanged();
						refresh();
					}}
				/>
				<LunaSwitchSetting
					title="Covers and pictures"
					desc="Turn off for plain text rows"
					checked={storage.images}
					onChange={(_: unknown, checked?: boolean) => {
						storage.images = checked ?? false;
						refresh();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Sidebar" desc="The Collection links of TIDAL's left sidebar">
				<LunaSwitchSetting
					title="Artists first"
					desc="Order: Artists, Albums, Tracks, Playlists, Save for Later, Videos, Mixes & Radio"
					checked={storage.collectionOrder}
					onChange={(_: unknown, checked?: boolean) => {
						storage.collectionOrder = checked ?? false;
						updateCollectionLinks();
						refresh();
					}}
				/>
				<LunaSwitchSetting
					title="Hide Videos"
					checked={storage.hideVideos}
					onChange={(_: unknown, checked?: boolean) => {
						storage.hideVideos = checked ?? false;
						updateCollectionLinks();
						refresh();
					}}
				/>
				<LunaSwitchSetting
					title="Hide Mixes & Radio"
					checked={storage.hideMixes}
					onChange={(_: unknown, checked?: boolean) => {
						storage.hideMixes = checked ?? false;
						updateCollectionLinks();
						refresh();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Diagnostic">
				<LunaButtonSetting
					title="Copy a diagnostic report"
					desc="Copies what the plugin sees (lists loaded, pages opened, where the pages and the switch sit, TIDAL's Collection links) to the clipboard, to share when something doesn't work"
					onClick={async () => {
						await copyToClipboard(diagnose());
						Messager.Info("Fast Collection: diagnostic copied to the clipboard");
					}}
				>
					Copy report
				</LunaButtonSetting>
			</LunaSettings>
		</>
	);
};
