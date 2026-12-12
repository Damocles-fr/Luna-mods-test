import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[NowPlayingBio]");
export const unloads = new Set<LunaUnload>();

