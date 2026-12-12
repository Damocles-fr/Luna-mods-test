import { Tracer, type LunaUnload } from "@luna/core";

export const { trace, errSignal } = Tracer("[FullscreenButton]");
export const unloads = new Set<LunaUnload>();
