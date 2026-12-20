// Main-process side of the plugin (Node.js). Luna asks once before this code may run.
//
// Everything this file can do on the disk:
// - list the music folders you chose (readdir, stat) and open .flac/.mp3 files READ ONLY to read their tags (tagReader.ts);
// - create the output folder and write the plugin's own result files in it (.txt, .csv, .json, new files only).
// Safety rules, checked here (not only in the page) before every action:
// - music folders and the output folder must be absolute paths;
// - the output folder can be neither a music folder, nor inside one, nor contain one (links resolved, letter case ignored on Windows);
// - nothing is ever written, renamed or deleted in the music folders.
import { mkdir, readdir, realpath, stat, writeFile } from "fs/promises";
import { basename, dirname, extname, isAbsolute, join, resolve, sep } from "path";

import { readTags, type TagFields } from "./tagReader";

const AUDIO = new Set([".flac", ".mp3"]);
const OUTPUT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(txt|csv|json)$/;
/** Folders Windows keeps at the root of a drive, never music */
const SKIP_DIRS = new Set(["$recycle.bin", "system volume information", "$windows.~bt", "$windows.~ws", "recycler"]);
const MAX_DEPTH = 64;

const caseless = process.platform === "win32" || process.platform === "darwin";
const key = (p: string) => (caseless ? p.toLowerCase() : p);
const withSep = (p: string) => (p.endsWith(sep) ? p : p + sep);
/** a is b, or inside b */
const within = (a: string, b: string) => key(a) === key(b) || key(withSep(a)).startsWith(key(withSep(b)));

/** Real path of a folder that may not exist yet: real path of its nearest existing parent + the rest */
const realPathOf = async (p: string): Promise<string> => {
	const full = resolve(p);
	try {
		return await realpath(full);
	} catch {
		const parent = dirname(full);
		if (parent === full) return full;
		return join(await realPathOf(parent), basename(full));
	}
};

export type FolderCheck = { ok: boolean; errors: string[]; roots: string[]; output?: string };

/** Checks the music folders and the output folder. Used by the page before a run, and here before every action */
export const checkFolders = async (roots: string[], output?: string): Promise<FolderCheck> => {
	const errors: string[] = [];
	const realRoots: string[] = [];
	for (const root of roots) {
		if (typeof root !== "string" || !isAbsolute(root)) {
			errors.push(`Music folder must be a full path: ${root}`);
			continue;
		}
		try {
			const real = await realpath(resolve(root));
			if (!(await stat(real)).isDirectory()) errors.push(`Not a folder: ${root}`);
			else realRoots.push(real);
		} catch (err) {
			errors.push(`Music folder not found: ${root} (${(err as Error).message})`);
		}
	}
	if (roots.length === 0) errors.push("Add at least one music folder");
	let realOutput: string | undefined;
	if (output !== undefined) {
		if (typeof output !== "string" || !output.trim() || !isAbsolute(output)) errors.push("Choose an output folder (full path)");
		else {
			realOutput = await realPathOf(output);
			for (const root of realRoots) {
				if (within(realOutput, root)) errors.push(`The output folder cannot be a music folder or inside one: ${output} is in ${root}`);
				else if (within(root, realOutput)) errors.push(`The output folder cannot contain a music folder: ${root} is in ${output}`);
			}
		}
	}
	return { ok: errors.length === 0, errors, roots: realRoots, output: realOutput };
};

export type ListResult = { files: string[]; errors: string[]; skippedLinks: number };

/** Every .flac and .mp3 file under the music folders (links and junctions are not followed, so no loops) */
export const listAudioFiles = async (roots: string[]): Promise<ListResult> => {
	const check = await checkFolders(roots);
	const files = new Set<string>();
	const errors = [...check.errors];
	let skippedLinks = 0;
	const walk = async (dir: string, depth: number) => {
		if (depth > MAX_DEPTH) {
			errors.push(`${dir}: too deep, skipped`);
			return;
		}
		let entries;
		try {
			entries = await readdir(dir, { withFileTypes: true });
		} catch (err) {
			errors.push(`${dir}: ${(err as Error).message}`);
			return;
		}
		for (const entry of entries) {
			const full = join(dir, entry.name);
			if (entry.isSymbolicLink()) skippedLinks++;
			else if (entry.isDirectory()) {
				if (!SKIP_DIRS.has(entry.name.toLowerCase())) await walk(full, depth + 1);
			} else if (entry.isFile() && AUDIO.has(extname(entry.name).toLowerCase())) files.add(full);
		}
	};
	// Nested music folders (one inside another) are read once
	const unique = [...new Map(check.roots.map((r) => [key(r), r])).values()];
	for (const root of unique.filter((r) => !unique.some((o) => o !== r && within(r, o)))) await walk(root, 0);
	return { files: [...files].sort((a, b) => a.localeCompare(b)), errors, skippedLinks };
};

export type TagResult = { path: string; fields?: TagFields; error?: string };

/** Reads the tags of a batch of files, read only. Only .flac/.mp3 files inside the music folders are opened */
export const readTagsBatch = async (roots: string[], paths: string[]): Promise<TagResult[]> => {
	const realRoots = (await checkFolders(roots)).roots;
	const results: TagResult[] = [];
	for (const path of paths) {
		const refuse = () => results.push({ path: String(path), error: "refused: not a .flac/.mp3 file inside the music folders" });
		if (typeof path !== "string" || !isAbsolute(path) || !AUDIO.has(extname(path).toLowerCase())) {
			refuse();
			continue;
		}
		try {
			// Real path (no "..", no link leading elsewhere) must be inside a music folder
			const real = await realpath(resolve(path));
			if (!realRoots.some((r) => within(real, r)) || !AUDIO.has(extname(real).toLowerCase())) {
				refuse();
				continue;
			}
			results.push({ path, fields: await readTags(real) });
		} catch (err) {
			results.push({ path, error: (err as Error)?.message ?? String(err) });
		}
	}
	return results;
};

/** Writes one result file in the output folder. Never overwrites a file (a number is added to the name), except the format string note */
export const writeOutputFile = async (roots: string[], output: string, name: string, content: string, bom: boolean) => {
	if (typeof name !== "string" || !OUTPUT_NAME.test(name)) throw new Error(`Refused output file name: ${name}`);
	if (typeof content !== "string") throw new Error("Refused output content");
	const check = await checkFolders(roots, output);
	if (!check.ok || !check.output) throw new Error(check.errors.join("; "));
	await mkdir(check.output, { recursive: true });
	// The folder exists now: check its real path again (in case a link appeared on the way)
	const again = await checkFolders(roots, output);
	if (!again.ok || !again.output) throw new Error(again.errors.join("; "));
	const data = (bom ? "\uFEFF" : "") + content;
	if (name === "mp3tag-format-string.txt") {
		const path = join(again.output, name);
		await writeFile(path, data, { encoding: "utf8", flag: "w" });
		return path;
	}
	const ext = extname(name);
	const base = name.slice(0, -ext.length);
	for (let n = 1; n < 1000; n++) {
		const path = join(again.output, n === 1 ? name : `${base}-${n}${ext}`);
		try {
			await writeFile(path, data, { encoding: "utf8", flag: "wx" });
			return path;
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
		}
	}
	throw new Error(`Could not find a free file name for ${name}`);
};
