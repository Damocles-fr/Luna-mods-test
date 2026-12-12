import { Messager } from "@luna/core";
import {
	LunaButtonSetting,
	LunaNumberSetting,
	LunaSelectItem,
	LunaSelectSetting,
	LunaSetting,
	LunaSettings,
	LunaSwitch,
	LunaSwitchSetting,
	LunaTrashButton,
} from "@luna/ui";
import React from "react";

import { copyToClipboard } from "../../../shared/clipboard";
import { diagnose } from "./diagnose";
import { CATALOG, catalogPageOf, setShortcuts as saveShortcuts, settingsChanged, shortcutOf, storage, type Shortcut } from "./storage";

type SwitchKey = "history" | "hideStudio" | "hideExplore" | "hidePurchases" | "renameProfiles" | "hideScrollbar" | "compactArtists" | "compactPages";

const useRefresh = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	return refresh;
};

/** Catalog pages not in the sidebar yet */
const addable = () => CATALOG.filter((page) => !storage.shortcuts.some((shortcut) => catalogPageOf(shortcut) === page));

const ADD_PROMPT = "add";

export const Settings = () => {
	const refresh = useRefresh();
	const update = () => {
		settingsChanged();
		refresh();
	};
	const setSwitch = (key: SwitchKey) => (_: unknown, checked?: boolean) => {
		storage[key] = checked ?? false;
		update();
	};
	const setShortcuts = (shortcuts: Shortcut[]) => {
		saveShortcuts(shortcuts);
		update();
	};
	const pages = addable();

	return (
		<>
			<LunaSettings title="History" desc="A History entry in the sidebar, with every track played: this session or all">
				<LunaSwitchSetting title="History in the sidebar" desc="Plays are recorded even when the entry is hidden" checked={storage.history} onChange={setSwitch("history")} />
				<LunaNumberSetting
					title="Count a track after (seconds)"
					desc="Tracks skipped sooner aren't added (a track shorter than twice this counts at half way)"
					min={1}
					max={600}
					value={storage.historyMinSeconds}
					onNumber={(seconds: number) => {
						storage.historyMinSeconds = seconds;
						update();
					}}
				/>
				<LunaNumberSetting
					title="Plays kept"
					desc="The oldest are dropped past this number"
					min={100}
					max={100_000}
					value={storage.historyLimit}
					onNumber={(limit: number) => {
						storage.historyLimit = limit;
						update();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Shortcuts" desc="TIDAL pages in the sidebar, in this order. Switch one off to hide it, or remove it.">
				{storage.shortcuts.map((shortcut, index) => (
					<LunaSetting key={shortcut.id} title={shortcut.label} desc={catalogPageOf(shortcut)?.desc ?? (shortcut.follow ? "Of the track playing" : undefined)}>
						<LunaSwitch
							checked={shortcut.enabled}
							onChange={(_: unknown, checked: boolean) =>
								setShortcuts(storage.shortcuts.map((other, otherIndex) => (otherIndex === index ? { ...other, enabled: checked } : other)))
							}
						/>
						<LunaTrashButton title="Remove" onClick={() => setShortcuts(storage.shortcuts.filter((_, otherIndex) => otherIndex !== index))} />
					</LunaSetting>
				))}
				<LunaSelectSetting
					title="Add a page"
					desc="Pages that take several clicks to reach in TIDAL. They go in the sidebar in this list's order."
					value={ADD_PROMPT}
					onChange={(event: { target: { value: unknown } }) => {
						const shortcut = shortcutOf(String(event.target.value));
						if (shortcut !== undefined) setShortcuts([...storage.shortcuts, shortcut]);
					}}
				>
					<LunaSelectItem value={ADD_PROMPT} disabled>
						{pages.length > 0 ? "Choose a page…" : "Every page is in the sidebar"}
					</LunaSelectItem>
					{pages.map((page) => (
						<LunaSelectItem key={page.id} value={page.id}>
							{page.group} · {page.label}: {page.desc}
						</LunaSelectItem>
					))}
				</LunaSelectSetting>
			</LunaSettings>

			<LunaSettings title="Clean up" desc="TIDAL's own sidebar entries">
				<LunaSwitchSetting title="Hide Explore" checked={storage.hideExplore} onChange={setSwitch("hideExplore")} />
				<LunaSwitchSetting title="Hide Studio" checked={storage.hideStudio} onChange={setSwitch("hideStudio")} />
				<LunaSwitchSetting title="Hide Purchases" checked={storage.hidePurchases} onChange={setSwitch("hidePurchases")} />
				<LunaSwitchSetting title="Rename Profiles to Artists" checked={storage.renameProfiles} onChange={setSwitch("renameProfiles")} />
				<LunaSwitchSetting
					title="Hide the sidebar's scrollbar"
					desc="When the sidebar is too long for the window it scrolls as a whole; the mouse wheel still works without the scrollbar"
					checked={storage.hideScrollbar}
					onChange={setSwitch("hideScrollbar")}
				/>
			</LunaSettings>

			<LunaSettings title="Pages" desc="TIDAL's own pages">
				<LunaSwitchSetting
					title="Compact Your Favorite Artists"
					desc="Less space between the artists, more of them per row, no light frame around their pictures"
					checked={storage.compactArtists}
					onChange={setSwitch("compactArtists")}
				/>
				<LunaNumberSetting
					title="Artists per row"
					desc="On the compact Your Favorite Artists page"
					min={3}
					max={12}
					value={storage.artistsPerRow}
					onNumber={(count: number) => {
						storage.artistsPerRow = count;
						update();
					}}
				/>
				<LunaSwitchSetting
					title="Compact grid pages"
					desc="Pages of covers opened from the sidebar's shortcuts (albums, mixes, playlists...): less space between the rows"
					checked={storage.compactPages}
					onChange={setSwitch("compactPages")}
				/>
			</LunaSettings>

			<LunaSettings title="Diagnostic">
				<LunaButtonSetting
					title="Copy a diagnostic report"
					desc="Copies what the plugin sees of the sidebar and TIDAL's pages to the clipboard, to share when something doesn't work"
					onClick={async () => {
						await copyToClipboard(diagnose());
						Messager.Info("Sidebar Plus: diagnostic copied to the clipboard");
					}}
				>
					Copy report
				</LunaButtonSetting>
			</LunaSettings>
		</>
	);
};
