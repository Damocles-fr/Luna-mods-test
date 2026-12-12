import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[ExclusiveOutputSwitch]");
export const unloads = new Set<LunaUnload>();
