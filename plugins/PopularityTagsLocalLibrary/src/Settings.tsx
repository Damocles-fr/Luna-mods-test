import { showOpenDialog } from "@luna/lib.native";
import { LunaButtonSetting, LunaNumberSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaTrashButton } from "@luna/ui";
import React from "react";

import { checkFolders } from "./files.native";
import { MP3TAG_FORMAT, setting, thresholds } from "./output";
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
							if (status.running) return;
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
	const exact = storage.writeMode === "exact";
	const limits = thresholds();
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
						if (res.canceled || !res.filePaths?.length || status.running) return;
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
						if (res.canceled || !res.filePaths?.[0] || status.running) return;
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
					desc="Reads your tags and writes a short summary (files, album artists, ISRCs, files ready for a quick run). Nothing is sent to TIDAL"
					disabled={busy || !ready}
					onClick={() => run("scan")}
				>
					Scan
				</LunaButtonSetting>
				<LunaButtonSetting
					title="2. Complete run"
					desc="Every file is matched again on TIDAL (finds new and more popular versions, fills missing fields). For the first run, then every few months"
					disabled={busy || !ready}
					onClick={() => run("full")}
				>
					Complete
				</LunaButtonSetting>
				<LunaButtonSetting
					title="3. Quick run"
					desc="Files that already have TIDAL_TRACKID: new values of that track, its album and its artist, 20 files per request. New files, files without a value and recent tracks get the complete matching. For the monthly update"
					disabled={busy || !ready}
					onClick={() => run("quick")}
				>
					Quick
				</LunaButtonSetting>
				<LunaButtonSetting
					title="Stop"
					desc="Stops after the requests in progress and writes what was found so far (nothing while your files are still being read)"
					disabled={!busy}
					onClick={stop}
				>
					Stop
				</LunaButtonSetting>
				<div style={{ ...small, opacity: 0.8, margin: "0 16px" }}>Keep the TIDAL window visible while a run goes on: hidden, it slows down.</div>
				<ProgressPanel />
			</LunaSettings>

			<LunaSettings title="When to rewrite a file">
				<LunaSelectSetting
					title="Write rule"
					desc="Files without a value (or with 0) are always written. Normal: only real changes, to avoid rewriting thousands of files every month. All the files of an album always get the same album values, and those of an artist the same artist values"
					value={exact ? "exact" : "normal"}
					disabled={busy}
					onChange={(e: SelectEvent) => {
						if (status.running) return;
						storage.writeMode = (e.target.value === "exact" ? "exact" : "normal") as WriteMode;
						refresh();
					}}
				>
					<LunaSelectItem value="normal">Normal (thresholds below)</LunaSelectItem>
					<LunaSelectItem value="exact">Exact (every difference)</LunaSelectItem>
				</LunaSelectSetting>
				<LunaNumberSetting
					title="Recent tracks: points"
					desc={exact ? "Not used with the Exact rule" : "This year or last year: rewrite when the popularity moved at least this much"}
					min={1}
					max={20}
					value={limits.recent}
					disabled={busy || exact}
					onNumber={(n: number) => {
						if (status.running || exact) return;
						storage.recentThreshold = n;
						refresh();
					}}
				/>
				<LunaNumberSetting
					title="Older tracks: points"
					desc={
						exact
							? "Not used with the Exact rule"
							: "Rewrite when the popularity moved at least this much. Album and artist values: 5 points (or 10 % of followers), for all their files at once"
					}
					min={1}
					max={30}
					value={limits.old}
					disabled={busy || exact}
					onNumber={(n: number) => {
						if (status.running || exact) return;
						storage.oldThreshold = n;
						refresh();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Speed">
				<LunaNumberSetting
					title="Requests at the same time"
					desc="3 gives about 6 to 14 requests per second. Lower it if the log shows TIDAL asking to slow down (429)"
					min={1}
					max={6}
					value={setting(storage.parallel, 3, 1, 6)}
					disabled={busy}
					onNumber={(n: number) => {
						if (status.running) return;
						storage.parallel = n;
						refresh();
					}}
				/>
			</LunaSettings>

			<LunaSettings title="Mp3tag">
				<div style={{ ...small, margin: "0 16px 16px" }}>
					In Mp3tag: select the files, then Convert &gt; Text file - Tag, choose the mp3tag-import file and use this format string (also saved as
					mp3tag-format-string.txt). Lines are matched to files by their path.
					<pre style={{ whiteSpace: "pre-wrap", userSelect: "text", wordBreak: "break-all", margin: "6px 0 0" }}>{MP3TAG_FORMAT}</pre>
				</div>
			</LunaSettings>

			<LunaSettings title="MusicBee">
				<div style={{ ...small, margin: "0 16px 16px" }}>
					Close MusicBee before each Mp3tag import: it reads the new tags when it starts again. To see the values, define MusicBee custom tags for the
					fields you want, e.g. TIDAL Popularity = TIDAL_POPULARITY_WW. The guide MUSICBEE.md (GitHub page of this plugin) lists them, with ready-made
					virtual tags that show the popularity as bars.
				</div>
			</LunaSettings>
		</>
	);
};
