import { ReactiveStore } from "@luna/core";

export type Position = "end" | "beforeQueue";

export const storage = await ReactiveStore.getPluginStorage("FullscreenButton", {
	/** Show the button in the player bar */
	showButton: true,
	/** Where the button goes in the player bar */
	position: "end" as Position,
	/** F11 toggles fullscreen too */
	f11: true,
	/** Esc leaves fullscreen */
	escape: true,
	/** Hide TIDAL's top bar (title, arrows, search, window buttons) while in fullscreen */
	hideTopBar: true,
});
