import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[PopularityTags]");
export const unloads = new Set<LunaUnload>();
