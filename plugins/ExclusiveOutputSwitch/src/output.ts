import { Messager } from "@luna/core";
import { redux } from "@luna/lib";

import { storage } from "./storage";
import { trace, unloads } from "./unloads";

export type Device = { id: string; name: string; type?: string; nativeDeviceId?: string; controllableVolume?: boolean };
type Mode = "shared" | "exclusive";

/** TIDAL's id for System Default */
export const SYSTEM_DEFAULT = "default";
const TIMEOUT_MS = 4000;

export const player = () => {
	const p = (redux.store.getState() as any).player ?? {};
	return {
		activeDeviceId: String(p.activeDeviceId ?? SYSTEM_DEFAULT),
		activeDeviceMode: (p.activeDeviceMode === "exclusive" ? "exclusive" : "shared") as Mode,
		devices: (Array.isArray(p.availableDevices) ? p.availableDevices : []) as Device[],
		desiredDeviceMode: (p.desiredDeviceMode ?? {}) as Record<string, string>,
	};
};

export const isSystemDefault = (device: Device) => device.id === SYSTEM_DEFAULT || device.type === "systemDefault";

/** The outputs that can be put in exclusive mode (every one but System Default) */
export const choices = () => player().devices.filter((device) => !isSystemDefault(device));

/** The output the plugin puts in exclusive mode: the chosen one (by id, else by name), or the first that isn't System Default */
export const target = (): Device | undefined => {
	const list = choices();
	if (storage.targetId === "" && storage.targetName === "") return list[0];
	const byId = list.find((device) => device.id === storage.targetId);
	if (byId) return byId;
	const byName = list.find((device) => device.name === storage.targetName);
	// (Windows gave it a new id: remember that one)
	if (byName) storage.targetId = byName.id;
	return byName;
};

export const deviceName = (id: string) => player().devices.find((device) => device.id === id)?.name ?? (id === SYSTEM_DEFAULT ? "System Default" : id);

export type State = "on" | "off" | "missing";
/** on: the target output is playing in exclusive mode. missing: TIDAL doesn't list it (unplugged, turned off) */
export const state = (): State => {
	const device = target();
	if (!device) return "missing";
	const p = player();
	return p.activeDeviceId === device.id && p.activeDeviceMode === "exclusive" ? "on" : "off";
};

// ------------------ EVENTS (for the diagnostic report) ------------------
export const events: string[] = [];
export const note = (text: string) => {
	events.push(`${new Date().toLocaleTimeString()} ${text}`);
	if (events.length > 40) events.shift();
	trace.log(text);
};

// ------------------ TIDAL'S ACTIONS ------------------
/** Same as picking an output in TIDAL's Sound output menu */
const setDevice = async (id: string) => {
	if (player().activeDeviceId === id) return;
	note(`SET_ACTIVE_DEVICE ${id} (${deviceName(id)})`);
	await redux.interceptActionResp(() => redux.actions["player/SET_ACTIVE_DEVICE"](id), unloads, ["player/SET_ACTIVE_DEVICE_SUCCESS"], [], {
		timeoutMs: TIMEOUT_MS,
	});
	note(`SET_ACTIVE_DEVICE_SUCCESS, now ${player().activeDeviceId}`);
};

/** Same as the "Use exclusive mode" switch in TIDAL's More settings, for the output playing */
const setMode = async (mode: Mode) => {
	if (player().activeDeviceMode === mode) return;
	note(`SET_DEVICE_MODE ${mode}`);
	await redux.interceptActionResp(() => redux.actions["player/SET_DEVICE_MODE"](mode), unloads, ["player/SET_DEVICE_MODE_SUCCESS"], [], {
		timeoutMs: TIMEOUT_MS,
	});
	note(`SET_DEVICE_MODE_SUCCESS, now ${player().activeDeviceMode}`);
};

const inform = (text: string) => {
	if (storage.notify) Messager.Info(`Exclusive Output Switch: ${text}`);
};

const turnOn = async (device: Device) => {
	const p = player();
	// (where to come back to)
	storage.previousId = p.activeDeviceId;
	storage.previousName = deviceName(p.activeDeviceId);
	storage.previousMode = p.activeDeviceMode;
	await setDevice(device.id);
	await setMode("exclusive");
	if (state() !== "on") throw new Error(`TIDAL didn't put ${device.name} in exclusive mode`);
	inform(`${device.name}, exclusive mode`);
};

/** Where the second click goes: the output before the first click, System Default, or the same output in shared mode */
const wayBack = (device: Device): { id: string; mode: Mode } => {
	if (storage.back === "systemDefault") return { id: SYSTEM_DEFAULT, mode: "shared" };
	if (storage.back === "shared" || storage.previousId === "") return { id: device.id, mode: "shared" };
	const devices = player().devices;
	const previous = devices.find((d) => d.id === storage.previousId) ?? devices.find((d) => d.name === storage.previousName);
	if (!previous || previous.id === device.id) return { id: previous ? previous.id : SYSTEM_DEFAULT, mode: "shared" };
	return { id: previous.id, mode: storage.previousMode === "exclusive" && !isSystemDefault(previous) ? "exclusive" : "shared" };
};

const turnOff = async (device: Device) => {
	const back = wayBack(device);
	// (shared first, as when it's done by hand: TIDAL then remembers this output as shared)
	await setMode("shared");
	await setDevice(back.id);
	if (back.mode === "exclusive") await setMode("exclusive");
	inform(back.id === device.id ? `${device.name}, shared mode` : `${deviceName(back.id)}${back.mode === "exclusive" ? ", exclusive mode" : ""}`);
};

let busy = false;
export const isBusy = () => busy;
const listeners = new Set<() => void>();
/** Calls the listener when the button's state may have changed; returns a function that stops it */
export const onChange = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};
const changed = () => listeners.forEach((listener) => listener());

/** One click: exclusive mode on the target output, or back */
export const toggle = async () => {
	if (busy) return;
	const device = target();
	if (!device) {
		Messager.Warn("Exclusive Output Switch: the output isn't available (unplugged or turned off?)");
		return;
	}
	busy = true;
	changed();
	const on = state() === "on";
	note(`Click: ${on ? "back from" : "exclusive mode on"} ${device.name}`);
	try {
		if (on) await turnOff(device);
		else await turnOn(device);
	} catch (err) {
		note(`Failed: ${(err as Error)?.message ?? err}`);
		trace.msg.err.withContext("Exclusive Output Switch: the switch didn't work")(err);
	} finally {
		busy = false;
		changed();
	}
};

// TIDAL's player state: the button follows it, also when the output is changed in TIDAL's own menu
let signature = "";
const unsubscribe = redux.store.subscribe(() => {
	const p = player();
	const next = `${p.activeDeviceId}|${p.activeDeviceMode}|${p.devices.map((device) => device.id).join(",")}`;
	if (next === signature) return;
	signature = next;
	changed();
});
unloads.add(unsubscribe);
