// Read-only tag reader for .flac (Vorbis comments) and .mp3 (ID3v2.2 / 2.3 / 2.4, ID3v1 as a fallback).
// Runs in the main process (imported by files.native.ts). Files are opened with flag "r" (read only) and only the tag area is read:
// FLAC metadata blocks other than the Vorbis comment (pictures...) and ID3 frames we don't need are skipped, not read.
// Damaged files: every size read from a file is checked against the file size and against hard limits, so a broken header
// can neither make the reader allocate huge buffers nor loop forever. A damaged tag gives the fields read before the damage.
import { open, type FileHandle } from "fs/promises";

/** Field name (upper case, MusicBee / Mp3tag style) → values */
export type TagFields = Record<string, string[]>;

/** Only these fields are kept (plus every TIDAL_* field), to keep the data sent back to the page small */
const WANTED = new Set([
	"TITLE",
	"ARTIST",
	"ALBUMARTIST",
	"ALBUM ARTIST",
	"ALBUM_ARTIST",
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

const MAX_VALUE = 2000; // characters kept per value
const MAX_VALUES = 50; // values kept per field
const MAX_FRAME = 2 * 1024 * 1024; // a wanted ID3 frame bigger than this is skipped
const MAX_UNSYNC_TAG = 32 * 1024 * 1024; // whole-tag unsynchronisation: bigger tags are not read
const MAX_COMMENT_BLOCK = 16 * 1024 * 1024; // FLAC block length is 24 bits anyway

const add = (fields: TagFields, rawName: string, values: string[]) => {
	const name = rawName
		.replace(/\u0000/g, "")
		.trim()
		.toUpperCase();
	if (!name || !keep(name)) return;
	const list = (fields[name] ??= []);
	for (const v of values) {
		if (list.length >= MAX_VALUES) break;
		const clean = v.replace(/[\uFEFF\uFFFE\u0000]/g, "").trim();
		if (clean !== "") list.push(clean.slice(0, MAX_VALUE));
	}
	if (list.length === 0) delete fields[name];
};

type Reader = { fh: FileHandle; size: number };

/** Reads up to `length` bytes at `position`, never past the end of the file */
const readAt = async (r: Reader, position: number, length: number) => {
	const len = Math.max(0, Math.min(length, r.size - position));
	if (len === 0 || position < 0) return Buffer.alloc(0);
	const buffer = Buffer.alloc(len);
	const { bytesRead } = await r.fh.read(buffer, 0, len, position);
	return bytesRead === len ? buffer : buffer.subarray(0, bytesRead);
};

// ---------- FLAC ----------

const parseVorbisComment = (block: Buffer, fields: TagFields) => {
	if (block.length < 8) return;
	let pos = 0;
	const vendorLength = block.readUInt32LE(pos);
	pos += 4 + vendorLength;
	if (pos + 4 > block.length) return;
	const count = block.readUInt32LE(pos);
	pos += 4;
	for (let i = 0; i < count && pos + 4 <= block.length; i++) {
		const length = block.readUInt32LE(pos);
		pos += 4;
		if (length > block.length - pos) break; // damaged entry: keep what was read
		const entry = block.toString("utf8", pos, pos + length);
		pos += length;
		const eq = entry.indexOf("=");
		if (eq > 0) add(fields, entry.slice(0, eq), [entry.slice(eq + 1)]);
	}
};

const readFlac = async (r: Reader, start: number, fields: TagFields) => {
	const magic = (await readAt(r, start, 4)).toString("latin1");
	if (magic === "OggS") throw new Error("Ogg FLAC is not supported");
	if (magic !== "fLaC") throw new Error("not a FLAC file (no fLaC header)");
	let pos = start + 4;
	for (let guard = 0; guard < 1000 && pos + 4 <= r.size; guard++) {
		const header = await readAt(r, pos, 4);
		if (header.length < 4) break;
		const last = (header[0] & 0x80) !== 0;
		const type = header[0] & 0x7f;
		const length = header.readUIntBE(1, 3);
		pos += 4;
		if (type === 127) break; // invalid block type
		if (type === 4 && length <= MAX_COMMENT_BLOCK) parseVorbisComment(await readAt(r, pos, length), fields);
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

const utf16be = (b: Buffer) => {
	const even = Buffer.from(b.subarray(0, b.length - (b.length % 2)));
	even.swap16();
	return even.toString("utf16le");
};

/** Text of an ID3 frame. 0: ISO-8859-1, 1: UTF-16 with BOM, 2: UTF-16BE, 3: UTF-8 (unknown values: ISO-8859-1) */
const decodeText = (encoding: number, b: Buffer): string => {
	switch (encoding) {
		case 1: {
			// Each value may carry its own BOM: split on the 16-bit null first, then decode each part
			const parts: string[] = [];
			let start = 0;
			for (let i = 0; i + 1 < b.length; i += 2) {
				if (b[i] === 0 && b[i + 1] === 0) {
					parts.push(utf16WithBom(b.subarray(start, i)));
					start = i + 2;
				}
			}
			if (start < b.length) parts.push(utf16WithBom(b.subarray(start)));
			return parts.join("\u0000");
		}
		case 2:
			return utf16be(b);
		case 3:
			return b.toString("utf8");
		default:
			return b.toString("latin1");
	}
};
const utf16WithBom = (b: Buffer) => {
	if (b[0] === 0xfe && b[1] === 0xff) return utf16be(b.subarray(2));
	if (b[0] === 0xff && b[1] === 0xfe) return b.subarray(2, b.length - (b.length % 2)).toString("utf16le");
	return b.subarray(0, b.length - (b.length % 2)).toString("utf16le"); // no BOM: little-endian, like most Windows software
};

/** Values of a text frame: several values are separated by a null character (ID3v2.4, and some v2.3 writers) */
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
const WANTED_FRAMES = new Set([...Object.keys(ID3_NAMES), "TXXX", "TXX", "COMM", "COM"]);

const parseId3Frame = (id: string, data: Buffer, fields: TagFields) => {
	if (data.length < 2) return;
	const encoding = data[0];
	if (id === "TXXX" || id === "TXX") {
		const text = decodeText(encoding, data.subarray(1));
		const cut = text.indexOf("\u0000");
		if (cut < 0) return;
		add(fields, text.slice(0, cut), splitValues(text.slice(cut + 1)));
		return;
	}
	if (id === "COMM" || id === "COM") {
		if (data.length < 5) return;
		const text = decodeText(encoding, data.subarray(4));
		const cut = text.indexOf("\u0000");
		add(fields, "COMMENT", [cut < 0 ? text : text.slice(cut + 1).replace(/\u0000/g, " ")]);
		return;
	}
	const name = ID3_NAMES[id];
	if (name) add(fields, name, splitValues(decodeText(encoding, data.subarray(1))));
};

const validFrameId = (b: Buffer, length: number) => b.length >= length && /^[A-Z0-9]+$/.test(b.toString("latin1", 0, length));

/** Reads the ID3v2 tag at `start`. Returns the position right after it, or `start` if there is none */
const readId3 = async (r: Reader, start: number, fields: TagFields): Promise<number> => {
	const header = await readAt(r, start, 10);
	if (header.length < 10 || header.toString("latin1", 0, 3) !== "ID3") return start;
	const major = header[3];
	const flags = header[5];
	if (header[6] & 0x80 || header[7] & 0x80 || header[8] & 0x80 || header[9] & 0x80) return start; // not a valid size
	const tagSize = syncsafe(header, 6);
	const end = start + 10 + tagSize + (major === 4 && flags & 0x10 ? 10 : 0);
	if (major < 2 || major > 4) return end; // unknown version: skip the tag
	const tagEnd = Math.min(start + 10 + tagSize, r.size);

	// Whole-tag unsynchronisation (v2.2/v2.3, rare): read the whole tag and parse it from memory
	let tag: Buffer | undefined;
	if (flags & 0x80 && major < 4) {
		if (tagSize > MAX_UNSYNC_TAG) return end;
		tag = unsync(await readAt(r, start + 10, tagSize));
	}
	const base = start + 10;
	const limit = tag ? base + tag.length : tagEnd;
	const read = async (pos: number, length: number) =>
		tag ? tag.subarray(pos - base, Math.min(pos - base + length, tag.length)) : readAt(r, pos, Math.min(length, limit - pos));

	let pos = base;
	if (major === 2 && flags & 0x40) return end; // v2.2 compression: not supported
	if (major >= 3 && flags & 0x40) {
		// Extended header
		const ext = await read(pos, 4);
		if (ext.length < 4) return end;
		const extSize = major === 4 ? syncsafe(ext, 0) : ext.readUInt32BE(0) + 4;
		if (extSize < 4 || pos + extSize > limit) return end;
		pos += extSize;
	}

	const headerSize = major === 2 ? 6 : 10;
	const idLength = major === 2 ? 3 : 4;
	for (let guard = 0; guard < 20000 && pos + headerSize <= limit; guard++) {
		const fh = await read(pos, headerSize);
		if (fh.length < headerSize || fh[0] === 0) break; // padding
		if (!validFrameId(fh, idLength)) break;
		const id = fh.toString("latin1", 0, idLength);
		let size = major === 2 ? fh.readUIntBE(3, 3) : major === 4 ? syncsafe(fh, 4) : fh.readUInt32BE(4);
		// Some v2.4 writers store plain sizes instead of syncsafe ones. A byte with its high bit set cannot be syncsafe;
		// otherwise use the size that lands on a valid next frame (or on the padding / the end of the tag)
		if (major === 4) {
			const plain = fh.readUInt32BE(4);
			if (fh[4] & 0x80 || fh[5] & 0x80 || fh[6] & 0x80 || fh[7] & 0x80) size = plain;
			else if (plain !== size) {
				const landsWell = async (n: number) => {
					const at = pos + headerSize + n;
					if (at === limit) return true;
					const next = await read(at, 10);
					if (next.length === 0 || next[0] === 0) return true;
					return /^[A-Z][A-Z0-9]{3}$/.test(next.toString("latin1", 0, 4)) && next.length === 10 && syncsafe(next, 4) <= limit - at;
				};
				if (!(await landsWell(size)) && (await landsWell(plain))) size = plain;
			}
		}
		const formatFlags = major === 2 ? 0 : fh[9];
		pos += headerSize;
		if (size <= 0 || pos + size > limit) break; // damaged size: stop, keep what was read
		if (WANTED_FRAMES.has(id) && size <= MAX_FRAME) {
			// Compressed or encrypted frames are skipped
			const skip = major === 3 ? (formatFlags & 0xc0) !== 0 : major === 4 ? (formatFlags & 0x0c) !== 0 : false;
			if (!skip) {
				let data = await read(pos, size);
				if (major === 3 && formatFlags & 0x20) data = data.subarray(1); // grouping identity
				if (major === 4) {
					if (formatFlags & 0x40) data = data.subarray(1); // grouping identity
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

// ---------- ID3v1 (only when there is no ID3v2 title) ----------

const readId3v1 = async (r: Reader, fields: TagFields) => {
	if (r.size < 128) return;
	const b = await readAt(r, r.size - 128, 128);
	if (b.toString("latin1", 0, 3) !== "TAG") return;
	const text = (from: number, to: number) => b.toString("latin1", from, to).replace(/\u0000.*$/, "");
	if (!fields.TITLE) add(fields, "TITLE", [text(3, 33)]);
	if (!fields.ARTIST) add(fields, "ARTIST", [text(33, 63)]);
	if (!fields.ALBUM) add(fields, "ALBUM", [text(63, 93)]);
	if (!fields.YEAR) add(fields, "YEAR", [text(93, 97)]);
};

/** Reads the tags of one .flac or .mp3 file, read only */
export const readTags = async (path: string): Promise<TagFields> => {
	const fh = await open(path, "r");
	try {
		const r: Reader = { fh, size: (await fh.stat()).size };
		if (r.size === 0) throw new Error("empty file");
		const id3Fields: TagFields = {};
		let afterId3 = 0;
		try {
			afterId3 = await readId3(r, 0, id3Fields);
		} catch (err) {
			if (!Object.keys(id3Fields).length) throw err;
		}
		// A FLAC file can (wrongly) start with an ID3 tag; a ".mp3" can be a FLAC file in disguise
		const magic = (await readAt(r, afterId3, 4)).toString("latin1");
		if (/\.flac$/i.test(path) || magic === "fLaC") {
			const flacFields: TagFields = {};
			try {
				await readFlac(r, afterId3, flacFields);
			} catch (err) {
				if (!Object.keys(flacFields).length && !Object.keys(id3Fields).length) throw err;
			}
			// Vorbis comments win, ID3 fills what is missing
			for (const [k, v] of Object.entries(id3Fields)) if (!flacFields[k]) flacFields[k] = v;
			return flacFields;
		}
		if (!id3Fields.TITLE) await readId3v1(r, id3Fields);
		return id3Fields;
	} finally {
		await fh.close();
	}
};
