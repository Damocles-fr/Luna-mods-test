/** What the current run is doing, shown in the settings */
export type Status = {
	running: boolean;
	phase: string;
	detail: string;
	log: string[];
};

export const status: Status = { running: false, phase: "Idle", detail: "", log: [] };

const listeners = new Set<() => void>();
export const onStatus = (cb: () => void) => {
	listeners.add(cb);
	return () => listeners.delete(cb);
};

let pending = false;
const notify = () => {
	if (pending) return;
	pending = true;
	// One redraw per frame at most
	requestAnimationFrame(() => {
		pending = false;
		for (const cb of listeners) cb();
	});
};

export const setPhase = (phase: string, detail = "") => {
	status.phase = phase;
	status.detail = detail;
	notify();
};
export const setDetail = (detail: string) => {
	status.detail = detail;
	notify();
};
export const logLine = (line: string) => {
	status.log.push(`${new Date().toLocaleTimeString()}  ${line}`);
	if (status.log.length > 200) status.log.shift();
	notify();
};
export const setRunning = (running: boolean) => {
	status.running = running;
	notify();
};
