import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[LibraryPopularity]");
export const unloads = new Set<LunaUnload>();
