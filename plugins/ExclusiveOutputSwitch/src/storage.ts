import { ReactiveStore } from "@luna/core";

/** Next to TIDAL's Sound output button, or in its place */
export type Placement = "after" | "replace";
/** Where the second click takes you */
export type Back = "previous" | "systemDefault" | "shared";

export const storage = await ReactiveStore.getPluginStorage("ExclusiveOutputSwitch", {
	/** Output to put in exclusive mode ("" = automatic: the first output that isn't System Default) */
	targetId: "",
	/** Its name, to find it again if Windows gives it a new id */
	targetName: "",
	/** Show the button in the player bar */
	showButton: true,
	placement: "after" as Placement,
	back: "previous" as Back,
	/** A notification at each switch */
	notify: true,
	/** The output and mode before the last switch to exclusive mode, for the way back */
	previousId: "",
	previousName: "",
	previousMode: "shared",
});
