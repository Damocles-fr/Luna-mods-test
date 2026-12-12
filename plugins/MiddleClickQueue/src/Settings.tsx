import { ReactiveStore } from "@luna/core";
import { LunaSelectItem, LunaSelectSetting, LunaSettings, LunaSwitchSetting } from "@luna/ui";
import React from "react";

export type Position = "last" | "next";

export const storage = await ReactiveStore.getPluginStorage("MiddleClickQueue", {
	/** Where middle-clicked tracks go in the play queue */
	position: "last" as Position,
	/** Show a notification when TIDAL doesn't show its own */
	notify: true,
});

export const Settings = () => {
	const [position, setPosition] = React.useState(storage.position);
	const [notify, setNotify] = React.useState(storage.notify);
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
		</LunaSettings>
	);
};
