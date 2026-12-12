import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[PopularityMeter]");
export const unloads = new Set<LunaUnload>();

/** Last things the plugin did, for the diagnostic report */
export const events: string[] = [];
export const logEvent = (text: string) => {
	events.push(`${new Date().toLocaleTimeString()} ${text}`);
	if (events.length > 30) events.shift();
};
