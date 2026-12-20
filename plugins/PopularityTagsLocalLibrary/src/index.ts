import { stop } from "./run";
import { unloads } from "./unloads";

export { Settings } from "./Settings";
export { errSignal, trace, unloads } from "./unloads";

// Stop a run in progress when the plugin is disabled or reloaded
unloads.add(stop);
