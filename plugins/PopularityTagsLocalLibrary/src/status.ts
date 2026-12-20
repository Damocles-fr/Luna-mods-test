/** What the current run is doing, shown in the settings */
export type Status = {
	running: boolean;
	phase: string;
	detail: string;
	/** 0 to 1, or null when unknown */
	progress: number | null;
	/** Problems that stop a run before it starts (folders) */
	errors: string[];
	log: string[];
};

export const status: Status = { running: false, phase: "Ready", detail: "", progress: null, errors: [], log: [] };

const listeners = new Set<() => void>();
export const onStatus = (cb: () => void) => {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
};

let pending = false;
const notify = () => {
	if (pending) return;
	pending = true;
	// At most one redraw per 100 ms (timers are only slowed down when TIDAL is hidden, and then nobody looks)
	setTimeout(() => {
		pending = false;
		for (const cb of listeners) {
			try {
				cb();
			} catch {
				// a closed settings page: ignore
			}
		}
	}, 100);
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
export const setProgress = (progress: number | null) => {
	status.progress = progress === null ? null : Math.max(0, Math.min(1, progress));
	notify();
};
export const setErrors = (errors: string[]) => {
	status.errors = errors;
	notify();
};
export const logLine = (line: string) => {
	status.log.push(`${new Date().toLocaleTimeString()}  ${line}`);
	if (status.log.length > 300) status.log.shift();
	notify();
};
export const setRunning = (running: boolean) => {
	status.running = running;
	notify();
};
