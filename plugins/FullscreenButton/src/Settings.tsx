import { Messager } from "@luna/core";
import { LunaButtonSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

import { copyToClipboard } from "../../../shared/clipboard";
import { placeButton } from "./button";
import { diagnose } from "./diagnose";
import { isFullscreen, setTopBarHidden } from "./fullscreen";
import { storage, type Position } from "./storage";

type SwitchKey = "showButton" | "f11" | "escape" | "hideTopBar";

export const Settings = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	const setSwitch = (key: SwitchKey) => (_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => {
		storage[key] = checked ?? false;
		if (key === "showButton") placeButton();
		if (key === "hideTopBar") setTopBarHidden(isFullscreen() && storage.hideTopBar);
		refresh();
	};
	return (
		<>
			<LunaSettings>
				<LunaSwitchSetting
					title="Button in the player bar"
					desc="Shows the fullscreen button on the right of the player bar"
					checked={storage.showButton}
					onChange={setSwitch("showButton")}
				/>
				<LunaSelectSetting
					title="Button position"
					desc="Where the button goes among the player bar's buttons"
					value={storage.position}
					onChange={(event: { target: { value: unknown } }) => {
						storage.position = event.target.value as Position;
						placeButton();
						refresh();
					}}
				>
					<LunaSelectItem value="end">Right end</LunaSelectItem>
					<LunaSelectItem value="beforeQueue">Before the play queue button</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSwitchSetting title="F11" desc="F11 also turns fullscreen on and off" checked={storage.f11} onChange={setSwitch("f11")} />
				<LunaSwitchSetting title="Esc" desc="Esc leaves fullscreen" checked={storage.escape} onChange={setSwitch("escape")} />
				<LunaSwitchSetting
					title="Hide TIDAL's top bar"
					desc="In fullscreen, hides the bar at the top (arrows, search, window buttons) so the page uses the whole screen"
					checked={storage.hideTopBar}
					onChange={setSwitch("hideTopBar")}
				/>
			</LunaSettings>

			<LunaSettings title="Diagnostic">
				<LunaButtonSetting
					title="Copy a diagnostic report"
					desc="Copies what the plugin sees of the window, the top bar and the player bar to the clipboard, to share when something doesn't work"
					onClick={async () => {
						await copyToClipboard(diagnose());
						Messager.Info("Fullscreen Button: diagnostic copied to the clipboard");
					}}
				>
					Copy report
				</LunaButtonSetting>
			</LunaSettings>
		</>
	);
};
