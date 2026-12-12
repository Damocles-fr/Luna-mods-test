import { Messager } from "@luna/core";
import { LunaButtonSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

import { copyToClipboard } from "../../../shared/clipboard";
import { placeButton } from "./button";
import { diagnose } from "./diagnose";
import { choices, onChange, target } from "./output";
import { storage, type Back, type Placement } from "./storage";

const AUTOMATIC = "automatic";

export const Settings = () => {
	const [, refresh] = React.useReducer((count: number) => count + 1, 0);
	// (the list of outputs follows TIDAL's: an output plugged in while the settings are open shows up)
	React.useEffect(() => onChange(() => refresh()), []);
	const devices = choices();
	const current = target();
	const automatic = storage.targetId === "" && storage.targetName === "";
	// (a chosen output that's missing right now stays in the list, so the choice isn't lost)
	const missing = !automatic && !devices.some((device) => device.id === storage.targetId) && !current;

	return (
		<>
			<LunaSettings>
				<LunaSelectSetting
					title="Output"
					desc="The output the button puts in exclusive mode"
					value={automatic ? AUTOMATIC : (current?.id ?? storage.targetId)}
					onChange={(event: { target: { value: unknown } }) => {
						const id = String(event.target.value);
						const device = devices.find((d) => d.id === id);
						storage.targetId = id === AUTOMATIC ? "" : id;
						storage.targetName = id === AUTOMATIC ? "" : (device?.name ?? storage.targetName);
						placeButton();
						refresh();
					}}
				>
					<LunaSelectItem value={AUTOMATIC}>Automatic: {devices[0]?.name ?? "the first output that isn't System Default"}</LunaSelectItem>
					{devices.map((device) => (
						<LunaSelectItem key={device.id} value={device.id}>
							{device.name}
						</LunaSelectItem>
					))}
					{missing && <LunaSelectItem value={storage.targetId}>{storage.targetName || storage.targetId} (not found right now)</LunaSelectItem>}
				</LunaSelectSetting>
				<LunaSelectSetting
					title="Second click"
					desc="Where a click takes you back from exclusive mode"
					value={storage.back}
					onChange={(event: { target: { value: unknown } }) => {
						storage.back = event.target.value as Back;
						placeButton();
						refresh();
					}}
				>
					<LunaSelectItem value="previous">Back to where you were (System Default, or the same output in shared mode)</LunaSelectItem>
					<LunaSelectItem value="systemDefault">Always System Default</LunaSelectItem>
					<LunaSelectItem value="shared">Always the same output in shared mode</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSwitchSetting
					title="Button in the player bar"
					desc="Shows the button next to TIDAL's Sound output button"
					checked={storage.showButton}
					onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => {
						storage.showButton = checked ?? false;
						placeButton();
						refresh();
					}}
				/>
				<LunaSelectSetting
					title="Button position"
					desc="Next to TIDAL's Sound output button, or in its place (a right-click on the button still opens TIDAL's menu)"
					value={storage.placement}
					onChange={(event: { target: { value: unknown } }) => {
						storage.placement = event.target.value as Placement;
						placeButton();
						refresh();
					}}
				>
					<LunaSelectItem value="after">Right of TIDAL's Sound output button</LunaSelectItem>
					<LunaSelectItem value="replace">In place of TIDAL's Sound output button</LunaSelectItem>
				</LunaSelectSetting>
				<LunaSwitchSetting
					title="Notification"
					desc="A short message at each switch"
					checked={storage.notify}
					onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => {
						storage.notify = checked ?? false;
						refresh();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Diagnostic">
				<LunaButtonSetting
					title="Copy a diagnostic report"
					desc="Copies what the plugin sees of TIDAL's outputs and of the player bar, and its last switches, to the clipboard, to share when something doesn't work"
					onClick={async () => {
						await copyToClipboard(diagnose());
						Messager.Info("Exclusive Output Switch: diagnostic copied to the clipboard");
					}}
				>
					Copy report
				</LunaButtonSetting>
			</LunaSettings>
		</>
	);
};
