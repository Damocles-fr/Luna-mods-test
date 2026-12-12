import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[FastCollection]");
export const unloads = new Set<LunaUnload>();
