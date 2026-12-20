// Main-process side of the plugin (Node.js). Luna asks once before this code may run.
// What it does on the disk: lists folders, opens .flac/.mp3 files READ ONLY to read their tags,
// and writes the plugin's own result files (.txt, .csv, .json only) in the output folder you choose.
// It never writes, renames or deletes a music file.
import { mkdir, readdir, stat, writeFile } from "fs/promises";
import { extname, join } from "path";

import { readTags, type TagFields } from "./tagReader";

const AUDIO = new Set([".flac", ".mp3"]);
const OUTPUT = new Set([".txt", ".csv", ".json"]);

export type ListResult = { files: string[]; errors: string[] };

/** Every .flac and .mp3 file under the given folders */
export const listAudioFiles = async (roots: string[]): Promise<ListResult> => {
	const files: string[] = [];
	const errors: string[] = [];
	const walk = async (dir: string) => {
		let entries;
		try {
			entries = await readdir(dir, { withFileTypes: true });
		} catch (err) {
			errors.push(`${dir}: ${(err as Error).message}`);
			return;
		}
		for (const entry of entries) {
			const full = join(dir, entry.name);
			if (entry.isDirectory()) await walk(full);
			else if (entry.isFile() && AUDIO.has(extname(entry.name).toLowerCase())) files.push(full);
		}
	};
	for (const root of roots) {
		try {
			if (!(await stat(root)).isDirectory()) {
				errors.push(`${root}: not a folder`);
				continue;
			}
		} catch (err) {
			errors.push(`${root}: ${(err as Error).message}`);
			continue;
		}
		await walk(root);
	}
	files.sort((a, b) => a.localeCompare(b));
	return { files, errors };
};

export type TagResult = { path: string; fields?: TagFields; error?: string };

/** Reads the tags of a batch of files (read only) */
export const readTagsBatch = async (paths: string[]): Promise<TagResult[]> => {
	const results: TagResult[] = [];
	for (const path of paths) {
		try {
			results.push({ path, fields: await readTags(path) });
		} catch (err) {
			results.push({ path, error: (err as Error).message });
		}
	}
	return results;
};

/** Writes one of the plugin's result files. Only .txt, .csv and .json are allowed */
export const writeOutputFile = async (folder: string, name: string, content: string, bom: boolean) => {
	if (!OUTPUT.has(extname(name).toLowerCase()) || /[\\/]/.test(name)) throw new Error(`Refused output file name: ${name}`);
	await mkdir(folder, { recursive: true });
	const path = join(folder, name);
	await writeFile(path, (bom ? "\uFEFF" : "") + content, "utf8");
	return path;
};
