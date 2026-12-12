import { ReactiveStore } from "@luna/core";
import { LunaSelectItem, LunaSelectSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

export type Position = "last" | "next";

export const storage = await ReactiveStore.getPluginStorage("MiddleClickQueue", {
	/** Where middle-clicked tracks go in the play queue */
	position: "last" as Position,
	/** Show a notification when TIDAL doesn't show its own */
	notify: true,
	/** Copy a report of what's under the mouse on each middle click, to help fix places where it doesn't work */
	diagnostic: false,
});

export const Settings = () => {
	const [position, setPosition] = React.useState(storage.position);
	const [notify, setNotify] = React.useState(storage.notify);
	const [diagnostic, setDiagnostic] = React.useState(storage.diagnostic);
	return (
		<LunaSettings>
			<LunaSelectSetting
				title="Add to"
				desc="Where a middle-clicked track or album goes in the play queue"
				value={position}
				onChange={(event: { target: { value: unknown } }) => setPosition((storage.position = event.target.value as Position))}
			>
				<LunaSelectItem value="last">End of the queue</LunaSelectItem>
				<LunaSelectItem value="next">Right after the current track</LunaSelectItem>
			</LunaSelectSetting>
			<LunaSwitchSetting
				title="Notification"
				desc="Show “Added to queue” when TIDAL doesn't show its own notification"
				checked={notify}
				onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => setNotify((storage.notify = checked ?? false))}
			/>
			<LunaSwitchSetting
				title="Diagnostic mode"
				desc="Each middle click copies a report of what's under the mouse to the clipboard, to share when it doesn't work somewhere"
				checked={diagnostic}
				onChange={(_: React.ChangeEvent<HTMLInputElement>, checked?: boolean) => setDiagnostic((storage.diagnostic = checked ?? false))}
			/>
		</LunaSettings>
	);
};
