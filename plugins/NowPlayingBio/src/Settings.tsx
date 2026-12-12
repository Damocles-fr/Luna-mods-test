import { Messager } from "@luna/core";
import { LunaButtonSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

import { copyToClipboard } from "../../../shared/clipboard";
import { diagnose } from "./diagnose";
import { storage, type PictureSize, type TextSize } from "./storage";

export const Settings = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	return (
		<>
			<LunaSettings>
				<LunaSelectSetting
					title="Text size"
					desc="Size of the biography's text (applies the next time Bio opens)"
					value={storage.textSize}
					onChange={(event: { target: { value: unknown } }) => {
						storage.textSize = event.target.value as TextSize;
						refresh();
					}}
				>
					<LunaSelectItem value="small">Small</LunaSelectItem>
					<LunaSelectItem value="normal">Normal</LunaSelectItem>
					<LunaSelectItem value="large">Large</LunaSelectItem>
					<LunaSelectItem value="xlarge">Extra large</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSwitchSetting
					title="Artist picture"
					desc="Shows the artist's picture next to their name"
					checked={storage.showPicture}
					onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => {
						storage.showPicture = checked ?? false;
						refresh();
					}}
				/>
				<LunaSelectSetting
					title="Artist picture size"
					desc="Size of the artist's picture (applies the next time Bio opens)"
					value={storage.pictureSizeName}
					onChange={(event: { target: { value: unknown } }) => {
						storage.pictureSizeName = event.target.value as PictureSize;
						refresh();
					}}
				>
					<LunaSelectItem value="small">Small</LunaSelectItem>
					<LunaSelectItem value="medium">Medium</LunaSelectItem>
					<LunaSelectItem value="large">Large</LunaSelectItem>
					<LunaSelectItem value="xlarge">Extra large</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSwitchSetting
					title="Remember Bio"
					desc="When you leave Now Playing on Bio, it opens on Bio again"
					checked={storage.rememberBio}
					onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => {
						storage.rememberBio = checked ?? false;
						refresh();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Diagnostic">
				<LunaButtonSetting
					title="Copy a diagnostic report"
					desc="Copies what the plugin sees of Now Playing (tabs, Credits panel, last biography) to the clipboard, to share when something doesn't work. Open Now Playing first."
					onClick={async () => {
						await copyToClipboard(diagnose());
						Messager.Info("Now Playing Bio: diagnostic copied to the clipboard");
					}}
				>
					Copy report
				</LunaButtonSetting>
			</LunaSettings>
		</>
	);
};
