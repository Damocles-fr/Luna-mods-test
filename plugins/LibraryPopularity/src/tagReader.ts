// Read-only tag reader for .flac (Vorbis comments) and .mp3 (ID3v2.2/2.3/2.4).
// Runs in the main process (imported by files.native.ts). It only opens files for reading and only reads the tag area:
// FLAC metadata blocks other than the Vorbis comment (pictures...) and ID3 frames we don't need are skipped, not read.
import { open, type FileHandle } from "fs/promises";

/** Field name (upper case, MusicBee / Mp3tag style) → values */
export type TagFields = Record<string, string[]>;

/** Only these fields are kept (plus every TIDAL_* field), to keep the data sent back to the page small */
const WANTED = new Set([
	"TITLE",
	"ARTIST",
	"ALBUMARTIST",
	"ALBUM ARTIST",
	"ALBUM",
	"ISRC",
	"UPC",
	"BARCODE",
	"COMMENT",
	"DESCRIPTION",
	"YEAR",
	"DATE",
	"ORIGINALDATE",
	"ORIGINALYEAR",
	"ORIGYEAR",
	"RELEASEDATE",
	"LISTENERS",
]);
const keep = (name: string) => WANTED.has(name) || name.startsWith("TIDAL_");

const add = (fields: TagFields, name: string, values: string[]) => {
	name = name.trim().toUpperCase();
	if (!keep(name)) return;
	const clean = values.map((v) => v.replace(/[\uFEFF\uFFFE]/g, "").trim()).filter((v) => v !== "");
	if (clean.length === 0) return;
	(fields[name] ??= []).push(...clean);
};

const readAt = async (fh: FileHandle, position: number, length: number) => {
	const buffer = Buffer.alloc(length);
	const { bytesRead } = await fh.read(buffer, 0, length, position);
	return bytesRead === length ? buffer : buffer.subarray(0, bytesRead);
};

// ---------- FLAC ----------

const parseVorbisComment = (block: Buffer, fields: TagFields) => {
	let pos = 0;
	const vendorLength = block.readUInt32LE(pos);
	pos += 4 + vendorLength;
	const count = block.readUInt32LE(pos);
	pos += 4;
	for (let i = 0; i < count && pos + 4 <= block.length; i++) {
		const length = block.readUInt32LE(pos);
		pos += 4;
		const entry = block.toString("utf8", pos, pos + length);
		pos += length;
		const eq = entry.indexOf("=");
		if (eq > 0) add(fields, entry.slice(0, eq), [entry.slice(eq + 1)]);
	}
};

const readFlac = async (fh: FileHandle, start: number, fields: TagFields) => {
	const magic = await readAt(fh, start, 4);
	if (magic.toString("latin1") !== "fLaC") throw new Error("not a FLAC stream");
	let pos = start + 4;
	for (let guard = 0; guard < 1000; guard++) {
		const header = await readAt(fh, pos, 4);
		if (header.length < 4) break;
		const last = (header[0] & 0x80) !== 0;
		const type = header[0] & 0x7f;
		const length = header.readUIntBE(1, 3);
		pos += 4;
		if (type === 4) parseVorbisComment(await readAt(fh, pos, length), fields);
		pos += length;
		if (last) break;
	}
};

// ---------- ID3v2 ----------

const syncsafe = (b: Buffer, offset: number) =>
	((b[offset] & 0x7f) << 21) | ((b[offset + 1] & 0x7f) << 14) | ((b[offset + 2] & 0x7f) << 7) | (b[offset + 3] & 0x7f);

/** Removes ID3 unsynchronisation (0xFF 0x00 → 0xFF) */
const unsync = (b: Buffer) => {
	const out = Buffer.alloc(b.length);
	let j = 0;
	for (let i = 0; i < b.length; i++) {
		out[j++] = b[i];
		if (b[i] === 0xff && b[i + 1] === 0x00) i++;
	}
	return out.subarray(0, j);
};

const decodeText = (encoding: number, b: Buffer) => {
	switch (encoding) {
		case 1: {
			// UTF-16 with BOM (each value may carry its own BOM)
			if (b[0] === 0xfe && b[1] === 0xff) return decodeText(2, b);
			return b.toString("utf16le");
		}
		case 2: {
			const swapped = Buffer.from(b.subarray(0, b.length - (b.length % 2)));
			swapped.swap16();
			return swapped.toString("utf16le");
		}
		case 3:
			return b.toString("utf8");
		default:
			return b.toString("latin1");
	}
};
const splitValues = (text: string) => text.replace(/\u0000+$/, "").split("\u0000");

const ID3_NAMES: Record<string, string> = {
	TIT2: "TITLE",
	TPE1: "ARTIST",
	TPE2: "ALBUMARTIST",
	TALB: "ALBUM",
	TSRC: "ISRC",
	TYER: "YEAR",
	TDRC: "DATE",
	TORY: "ORIGINALYEAR",
	TDOR: "ORIGINALDATE",
	TDRL: "RELEASEDATE",
	// ID3v2.2
	TT2: "TITLE",
	TP1: "ARTIST",
	TP2: "ALBUMARTIST",
	TAL: "ALBUM",
	TRC: "ISRC",
	TYE: "YEAR",
	TOR: "ORIGINALYEAR",
};

const parseId3Frame = (id: string, data: Buffer, fields: TagFields) => {
	if (data.length < 1) return;
	const encoding = data[0];
	if (id === "TXXX" || id === "TXX") {
		const text = decodeText(encoding, data.subarray(1));
		const cut = text.indexOf("\u0000");
		if (cut < 0) return;
		add(fields, text.slice(0, cut), splitValues(text.slice(cut + 1).replace(/^[\uFEFF\uFFFE]/, "")));
		return;
	}
	if (id === "COMM" || id === "COM") {
		if (data.length < 4) return;
		const text = decodeText(encoding, data.subarray(4));
		const cut = text.indexOf("\u0000");
		add(fields, "COMMENT", [cut < 0 ? text : text.slice(cut + 1)]);
		return;
	}
	const name = ID3_NAMES[id];
	if (name) add(fields, name, splitValues(decodeText(encoding, data.subarray(1))));
};

const WANTED_FRAMES = new Set([...Object.keys(ID3_NAMES), "TXXX", "TXX", "COMM", "COM"]);

/** Reads the ID3v2 tag at the start of the file. Returns the position right after it, or 0 if there is none */
const readId3 = async (fh: FileHandle, fields: TagFields): Promise<number> => {
	const header = await readAt(fh, 0, 10);
	if (header.length < 10 || header.toString("latin1", 0, 3) !== "ID3") return 0;
	const major = header[3];
	const flags = header[5];
	const tagSize = syncsafe(header, 6);
	const end = 10 + tagSize + (major === 4 && flags & 0x10 ? 10 : 0);
	if (major < 2 || major > 4) return end;

	// Whole-tag unsynchronisation (rare): read the whole tag and parse it from memory
	const wholeUnsync = (flags & 0x80) !== 0 && major < 4;
	let tag: Buffer | undefined;
	if (wholeUnsync) tag = unsync(await readAt(fh, 10, tagSize));
	const read = async (pos: number, length: number) => (tag ? tag.subarray(pos - 10, pos - 10 + length) : readAt(fh, pos, length));
	const limit = tag ? 10 + tag.length : 10 + tagSize;

	let pos = 10;
	// Extended header
	if (major >= 3 && flags & 0x40) {
		const ext = await read(pos, 4);
		pos += major === 4 ? syncsafe(ext, 0) : ext.readUInt32BE(0) + 4;
	}

	const headerSize = major === 2 ? 6 : 10;
	const idLength = major === 2 ? 3 : 4;
	while (pos + headerSize <= limit) {
		const fh2 = await read(pos, headerSize);
		if (fh2.length < headerSize || fh2[0] === 0) break; // padding
		const id = fh2.toString("latin1", 0, idLength);
		if (!/^[A-Z0-9]+$/.test(id)) break;
		const size = major === 2 ? fh2.readUIntBE(3, 3) : major === 4 ? syncsafe(fh2, 4) : fh2.readUInt32BE(4);
		const formatFlags = major === 2 ? 0 : fh2[9];
		pos += headerSize;
		if (size <= 0 || pos + size > limit) break;
		if (WANTED_FRAMES.has(id)) {
			// Compressed or encrypted frames are skipped
			const compressedOrEncrypted = major === 3 ? (formatFlags & 0xc0) !== 0 : major === 4 ? (formatFlags & 0x0c) !== 0 : false;
			if (!compressedOrEncrypted) {
				let data = await read(pos, size);
				if (major === 4) {
					if (formatFlags & 0x01) data = data.subarray(4); // data length indicator
					if (formatFlags & 0x02) data = unsync(data);
				}
				parseId3Frame(id, data, fields);
			}
		}
		pos += size;
	}
	return end;
};

/** Reads the tags of one .flac or .mp3 file, read only */
export const readTags = async (path: string): Promise<TagFields> => {
	const fields: TagFields = {};
	const fh = await open(path, "r");
	try {
		const afterId3 = await readId3(fh, fields);
		if (/\.flac$/i.test(path)) {
			// A FLAC file can (wrongly) start with an ID3 tag: its Vorbis comment wins
			const flacFields: TagFields = {};
			await readFlac(fh, afterId3, flacFields);
			return Object.keys(flacFields).length ? flacFields : fields;
		}
		return fields;
	} finally {
		await fh.close();
	}
};
