import { showOpenDialog } from "@luna/lib.native";
import { LunaButtonSetting, LunaNumberSetting, LunaSelectItem, LunaSelectSetting, LunaSettings, LunaTextSetting } from "@luna/ui";
import React from "react";

import { MP3TAG_FORMAT } from "./output";
import { run, stop } from "./run";
import { onStatus, status } from "./status";
import { storage, type WriteMode } from "./storage";

type SelectEvent = { target: { value: unknown } };
type TextEvent = { target: { value: string } };

const StatusBox = () => {
	const [, refresh] = React.useReducer((n: number) => n + 1, 0);
	React.useEffect(() => {
		const off = onStatus(refresh);
		return () => void off();
	}, []);
	return (
		<div style={{ margin: "8px 16px 16px", fontSize: 13, lineHeight: 1.5 }}>
			<div>
				<b>{status.phase}</b>
				{status.detail ? ` · ${status.detail}` : ""}
			</div>
			{status.log.length > 0 && (
				<pre
					style={{
						maxHeight: 260,
						overflow: "auto",
						whiteSpace: "pre-wrap",
						userSelect: "text",
						background: "rgba(255,255,255,0.05)",
						padding: 8,
						borderRadius: 6,
						marginTop: 8,
					}}
				>
					{status.log.join("\n")}
				</pre>
			)}
		</div>
	);
};

export const Settings = () => {
	const [, refresh] = React.useReducer((n: number) => n + 1, 0);
	React.useEffect(() => {
		const off = onStatus(refresh);
		return () => void off();
	}, []);
	return (
		<>
			<LunaSettings title="Library">
				<LunaTextSetting
					title="Music folders"
					desc="One folder per line (for a first test, a single artist or album folder). Files are only read, never changed"
					multiline
					minRows={2}
					placeholder={"X:\\Music\nF:\\Music"}
					value={storage.folders}
					onChange={(e: TextEvent) => {
						storage.folders = e.target.value;
						refresh();
					}}
				/>
				<LunaTextSetting
					title="Output folder"
					desc="Where the Mp3tag import file, the report and the summary are written"
					value={storage.outputFolder}
					onChange={(e: TextEvent) => {
						storage.outputFolder = e.target.value;
						refresh();
					}}
				/>
				<LunaButtonSetting
					title="Choose the output folder"
					desc="Opens a folder picker"
					onClick={async () => {
						const res = await showOpenDialog({ properties: ["openDirectory", "createDirectory"] });
						if (!res.canceled && res.filePaths[0]) {
							storage.outputFolder = res.filePaths[0];
							refresh();
						}
					}}
				>
					Choose…
				</LunaButtonSetting>
			</LunaSettings>

			<LunaSettings title="When to rewrite a file">
				<LunaSelectSetting
					title="Write rule"
					desc="Files without a value (or with 0) are always written. Normal: only real changes, to avoid rewriting thousands of files every month"
					value={storage.writeMode}
					onChange={(e: SelectEvent) => {
						storage.writeMode = e.target.value as WriteMode;
						refresh();
					}}
				>
					<LunaSelectItem value="normal">Normal (thresholds below)</LunaSelectItem>
					<LunaSelectItem value="exact">Exact (every difference)</LunaSelectItem>
				</LunaSelectSetting>
				<LunaNumberSetting
					title="Recent tracks (this year and last year): points"
					desc="Rewrite when the popularity moved at least this much"
					min={1}
					max={20}
					value={storage.recentThreshold}
					onNumber={(n: number) => (storage.recentThreshold = n)}
				/>
				<LunaNumberSetting
					title="Older tracks: points"
					desc="Rewrite when the popularity moved at least this much"
					min={1}
					max={30}
					value={storage.oldThreshold}
					onNumber={(n: number) => (storage.oldThreshold = n)}
				/>
				<LunaNumberSetting
					title="Requests at the same time"
					desc="3 is about 6-7 requests per second. Keep the TIDAL window visible while it runs"
					min={1}
					max={6}
					value={storage.parallel}
					onNumber={(n: number) => (storage.parallel = n)}
				/>
			</LunaSettings>

			<LunaSettings title="Run">
				<LunaButtonSetting
					title="1. Scan only"
					desc="Reads the tags of your files and writes a short summary (number of files, album artists, ISRCs). Nothing is sent to TIDAL"
					disabled={status.running}
					onClick={() => run("scan")}
				>
					Scan
				</LunaButtonSetting>
				<LunaButtonSetting
					title="2. Get TIDAL popularity"
					desc="Scan + TIDAL (read only) + result files: an import file for Mp3tag, a report (.csv) and a summary. Your music files are not changed"
					disabled={status.running}
					onClick={() => run("full")}
				>
					Run
				</LunaButtonSetting>
				<LunaButtonSetting
					title="Stop"
					desc="Stops after the requests in progress and writes what was found so far"
					disabled={!status.running}
					onClick={stop}
				>
					Stop
				</LunaButtonSetting>
				<StatusBox />
			</LunaSettings>

			<LunaSettings title="Mp3tag">
				<div style={{ margin: "0 16px 16px", fontSize: 13, lineHeight: 1.5 }}>
					Mp3tag: select the files, then Convert &gt; Text file - Tag, choose the mp3tag-import file and use this format string (also saved as
					mp3tag-format-string.txt):
					<pre style={{ whiteSpace: "pre-wrap", userSelect: "text", wordBreak: "break-all" }}>{MP3TAG_FORMAT}</pre>
				</div>
			</LunaSettings>
		</>
	);
};
