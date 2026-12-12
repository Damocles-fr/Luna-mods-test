import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[PopularityMeter]");
export const unloads = new Set<LunaUnload>();
