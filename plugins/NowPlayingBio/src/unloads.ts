import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[NowPlayingBio]");
export const unloads = new Set<LunaUnload>();

/** The last things the plugin did, for the diagnostic report */
export const events: string[] = [];
export const logEvent = (event: string) => {
	events.push(`${new Date().toLocaleTimeString()} ${event}`);
	if (events.length > 25) events.shift();
};
