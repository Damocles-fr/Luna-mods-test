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
import { lastPage, samePath, sectionKey, shortcutFor } from "./navigation";
import { BECAUSE_SECTION, DEFAULT_SHORTCUTS, setShortcuts as saveShortcuts, settingsChanged, storage, type PageLink, type Shortcut } from "./storage";

type SwitchKey = "history" | "hideStudio" | "hidePurchases" | "renameProfiles";

const useRefresh = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	return refresh;
};

/** Pages that can be added: the last page visited, then the built in ones that were removed and the sections' pages, by name */
const candidates = (): PageLink[] => {
	const taken = (page: PageLink) =>
		storage.shortcuts.some((shortcut) => samePath(shortcut.path, page.path) || (shortcut.follow && shortcut.source === sectionKey(page.label)));
	const list: PageLink[] = [];
	const add = (page: PageLink | undefined) => {
		if (page === undefined || page.path === "" || taken(page) || list.some((known) => samePath(known.path, page.path))) return;
		// Each album's "Because you listened to" is on the plugin's page of them all
		if (BECAUSE_SECTION.test(page.path)) return;
		list.push(page);
	};
	const sections = [...DEFAULT_SHORTCUTS, ...storage.discovered].sort((a, b) => a.label.localeCompare(b.label));
	add(lastPage && { label: lastPage.label, path: lastPage.path });
	for (const page of sections) add({ label: page.label, path: page.path });
	return list;
};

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
	const pages = candidates();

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
					<LunaSetting key={shortcut.id} title={shortcut.label} desc={shortcut.follow ? "Of the track playing" : undefined}>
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
					desc="The last TIDAL page you opened before these settings, and the sections with a “View all” link seen on Home and album pages (open them once to list them). Album and artist sections follow the track playing."
					value={ADD_PROMPT}
					onChange={(event: { target: { value: unknown } }) => {
						const page = pages.find((candidate) => candidate.path === event.target.value);
						if (page === undefined) return;
						const builtIn = DEFAULT_SHORTCUTS.find((shortcut) => samePath(shortcut.path, page.path));
						setShortcuts([...storage.shortcuts, builtIn ?? shortcutFor(page)]);
					}}
				>
					<LunaSelectItem value={ADD_PROMPT} disabled>
						{pages.length > 0 ? "Choose a page…" : "No page to add yet"}
					</LunaSelectItem>
					{pages.map((page) => (
						<LunaSelectItem key={page.path} value={page.path}>
							{page === pages[0] && lastPage && samePath(page.path, lastPage.path) ? `Last page opened: ${page.label}` : page.label}
						</LunaSelectItem>
					))}
				</LunaSelectSetting>
			</LunaSettings>

			<LunaSettings title="Clean up" desc="TIDAL's own sidebar entries">
				<LunaSwitchSetting title="Hide Studio" checked={storage.hideStudio} onChange={setSwitch("hideStudio")} />
				<LunaSwitchSetting title="Hide Purchases" checked={storage.hidePurchases} onChange={setSwitch("hidePurchases")} />
				<LunaSwitchSetting title="Rename Profiles to Artists" checked={storage.renameProfiles} onChange={setSwitch("renameProfiles")} />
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
