import { showOpenDialog } from "@luna/lib.native";
import { LunaButtonSetting, LunaNumberSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaTrashButton } from "@luna/ui";
import React from "react";

import { checkFolders } from "./files.native";
import { MP3TAG_FORMAT } from "./output";
import { run, stop } from "./run";
import { onStatus, setErrors, status } from "./status";
import { folderList, storage, type WriteMode } from "./storage";

type SelectEvent = { target: { value: unknown } };

/** Re-renders the component whenever the run's status changes */
const useStatus = () => {
	const [, refresh] = React.useReducer((n: number) => n + 1, 0);
	React.useEffect(() => onStatus(refresh), []);
	return refresh;
};

/** Checks the folders right away, so problems show before a run */
const validate = async () => {
	const out = String(storage.outputFolder ?? "").trim();
	try {
		const check = await checkFolders(folderList(), out ? out : undefined);
		setErrors(check.errors.filter((e) => !(folderList().length === 0 && e.startsWith("Add at least"))));
	} catch (err) {
		setErrors([`Could not check the folders: ${(err as Error)?.message ?? err}`]);
	}
};

const small: React.CSSProperties = { fontSize: 13, lineHeight: 1.5 };

const FolderList = ({ busy, refresh }: { busy: boolean; refresh: () => void }) => {
	const folders = folderList();
	if (!folders.length) return <span style={{ opacity: 0.7 }}>No folder yet</span>;
	return (
		<span style={{ display: "block", marginTop: 4 }}>
			{folders.map((f) => (
				<span key={f} style={{ display: "flex", alignItems: "center", gap: 4, wordBreak: "break-all" }}>
					<LunaTrashButton
						title="Remove this folder from the list (nothing is deleted on the disk)"
						size="small"
						disabled={busy}
						onClick={() => {
							storage.folders = folderList().filter((x) => x !== f);
							refresh();
							validate();
						}}
					/>
					<code>{f}</code>
				</span>
			))}
		</span>
	);
};

const ProgressPanel = () => {
	useStatus();
	const pct = status.progress === null ? null : Math.round(status.progress * 100);
	return (
		<div style={{ ...small, margin: "4px 16px 16px" }}>
			<div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
				<b>{status.phase}</b>
				{pct !== null && <span>{pct} %</span>}
			</div>
			<div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.12)", overflow: "hidden", margin: "6px 0" }}>
				<div
					style={{
						height: "100%",
						width: pct === null ? (status.running ? "100%" : "0%") : `${pct}%`,
						background: "#fdd835",
						opacity: pct === null && status.running ? 0.35 : 1,
						transition: "width 0.3s",
					}}
				/>
			</div>
			{status.detail && <div style={{ wordBreak: "break-word" }}>{status.detail}</div>}
			{status.log.length > 0 && (
				<pre
					style={{
						maxHeight: 220,
						overflow: "auto",
						whiteSpace: "pre-wrap",
						wordBreak: "break-all",
						userSelect: "text",
						background: "rgba(255,255,255,0.05)",
						padding: 8,
						borderRadius: 6,
						margin: "8px 0 0",
						fontSize: 12,
					}}
				>
					{status.log.join("\n")}
				</pre>
			)}
		</div>
	);
};

export const Settings = () => {
	const refresh = useStatus();
	React.useEffect(() => {
		validate();
	}, []);
	const busy = status.running;
	const ready = folderList().length > 0 && String(storage.outputFolder ?? "").trim() !== "" && status.errors.length === 0;
	return (
		<>
			<LunaSettings title="Folders">
				<LunaButtonSetting
					title="Music folders (read only)"
					desc={
						<>
							Your .flac and .mp3 files are only read, never changed. For a first test, add a single album folder.
							<FolderList busy={busy} refresh={refresh} />
						</>
					}
					disabled={busy}
					onClick={async () => {
						const res = await showOpenDialog({ title: "Music folders (read only)", properties: ["openDirectory", "multiSelections"] });
						if (res.canceled || !res.filePaths?.length) return;
						const list = folderList();
						for (const p of res.filePaths) if (!list.some((x) => x.toLowerCase() === p.toLowerCase())) list.push(p);
						storage.folders = list;
						refresh();
						validate();
					}}
				>
					Add…
				</LunaButtonSetting>
				<LunaButtonSetting
					title="Output folder"
					desc={
						<>
							Where the Mp3tag import file, the report and the summary go. It must be outside your music folders.
							<span style={{ display: "block", marginTop: 4, wordBreak: "break-all" }}>
								{storage.outputFolder ? <code>{storage.outputFolder}</code> : <span style={{ opacity: 0.7 }}>Not chosen yet</span>}
							</span>
						</>
					}
					disabled={busy}
					onClick={async () => {
						const res = await showOpenDialog({ title: "Output folder", properties: ["openDirectory", "createDirectory"] });
						if (res.canceled || !res.filePaths?.[0]) return;
						storage.outputFolder = res.filePaths[0];
						refresh();
						validate();
					}}
				>
					Choose…
				</LunaButtonSetting>
				{status.errors.length > 0 && (
					<div style={{ ...small, color: "#ff8a80", margin: "0 16px 12px" }}>
						{status.errors.map((e) => (
							<div key={e}>⚠ {e}</div>
						))}
					</div>
				)}
			</LunaSettings>

			<LunaSettings title="Run">
				<LunaButtonSetting
					title="1. Scan only"
					desc="Reads your tags and writes a short summary (files, album artists, ISRCs). Nothing is sent to TIDAL"
					disabled={busy || !ready}
					onClick={() => run("scan")}
				>
					Scan
				</LunaButtonSetting>
				<LunaButtonSetting
					title="2. Get TIDAL popularity"
					desc="Scan, then TIDAL (read only), then the result files. Keep the TIDAL window visible while it runs"
					disabled={busy || !ready}
					onClick={() => run("full")}
				>
					Run
				</LunaButtonSetting>
				<LunaButtonSetting title="Stop" desc="Stops after the requests in progress and writes what was found so far" disabled={!busy} onClick={stop}>
					Stop
				</LunaButtonSetting>
				<ProgressPanel />
			</LunaSettings>

			<LunaSettings title="When to rewrite a file">
				<LunaSelectSetting
					title="Write rule"
					desc="Files without a value (or with 0) are always written. Normal: only real changes, to avoid rewriting thousands of files every month"
					value={storage.writeMode}
					disabled={busy}
					onChange={(e: SelectEvent) => {
						storage.writeMode = e.target.value === "exact" ? "exact" : ("normal" as WriteMode);
						refresh();
					}}
				>
					<LunaSelectItem value="normal">Normal (thresholds below)</LunaSelectItem>
					<LunaSelectItem value="exact">Exact (every difference)</LunaSelectItem>
				</LunaSelectSetting>
				<LunaNumberSetting
					title="Recent tracks: points"
					desc="This year or last year: rewrite when the popularity moved at least this much"
					min={1}
					max={20}
					value={storage.recentThreshold}
					disabled={busy}
					onNumber={(n: number) => (storage.recentThreshold = n)}
				/>
				<LunaNumberSetting
					title="Older tracks: points"
					desc="Rewrite when the popularity moved at least this much"
					min={1}
					max={30}
					value={storage.oldThreshold}
					disabled={busy}
					onNumber={(n: number) => (storage.oldThreshold = n)}
				/>
				<LunaNumberSetting
					title="Requests at the same time"
					desc="3 gives about 6-7 requests per second"
					min={1}
					max={6}
					value={storage.parallel}
					disabled={busy}
					onNumber={(n: number) => (storage.parallel = n)}
				/>
			</LunaSettings>

			<LunaSettings title="Mp3tag">
				<div style={{ ...small, margin: "0 16px 16px" }}>
					In Mp3tag: select the files, then Convert &gt; Text file - Tag, choose the mp3tag-import file and use this format string (also saved as
					mp3tag-format-string.txt). Lines are matched to files by their path.
					<pre style={{ whiteSpace: "pre-wrap", userSelect: "text", wordBreak: "break-all", margin: "6px 0 0" }}>{MP3TAG_FORMAT}</pre>
				</div>
			</LunaSettings>
		</>
	);
};
