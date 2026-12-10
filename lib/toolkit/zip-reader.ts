export type ZipEntry = {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  isDirectory: boolean;
  isEncrypted: boolean;
};

const EOCD_SIG = 0x06054b50;
const EOCD64_SIG = 0x06064b50;
const EOCD64_LOCATOR_SIG = 0x07064b50;
const CD_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
const UTF8_FLAG = 0x0800;
const ENCRYPTED_FLAG = 0x0001;
const U32_MAX = 0xffffffff;

const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
const latin1Decoder = new TextDecoder('latin1');

function decodeEntryName(bytes: Uint8Array, flags: number): string {
  if ((flags & UTF8_FLAG) !== 0) {
    return utf8Decoder.decode(bytes);
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return latin1Decoder.decode(bytes);
  }
}

/** Same comparison form for names written in the chat text and names stored in the archive. */
export function normalizeEntryName(name: string): string {
  return name
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/\\/g, '/')
    .normalize('NFC')
    .trim()
    .toLowerCase();
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path;
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Reads a ZIP straight from disk in slices, so a multi-gigabyte chat export never has to fit in memory. */
export class ZipArchive {
  private readonly byPath = new Map<string, ZipEntry>();
  private readonly byBase = new Map<string, ZipEntry>();

  private constructor(private readonly source: Blob, readonly entries: ZipEntry[]) {
    for (const entry of entries) {
      if (entry.isDirectory) continue;
      const path = normalizeEntryName(entry.name);
      if (!this.byPath.has(path)) this.byPath.set(path, entry);
      const base = baseName(path);
      if (!this.byBase.has(base)) this.byBase.set(base, entry);
    }
  }

  static async open(source: Blob): Promise<ZipArchive> {
    return new ZipArchive(source, await ZipArchive.readDirectory(source));
  }

  private static async readRange(source: Blob, start: number, end: number): Promise<Uint8Array> {
    return new Uint8Array(await source.slice(start, end).arrayBuffer());
  }

  private static async readDirectory(source: Blob): Promise<ZipEntry[]> {
    if (source.size < 22) {
      throw new Error('Archive is too small to be a valid ZIP file.');
    }

    const tailStart = Math.max(0, source.size - 22 - 0xffff);
    const tail = await ZipArchive.readRange(source, tailStart, source.size);
    const tailView = viewOf(tail);
    let eocd = -1;
    let looseEocd = -1;
    for (let offset = tail.length - 22; offset >= 0; offset -= 1) {
      if (tailView.getUint32(offset, true) !== EOCD_SIG) continue;
      if (looseEocd < 0) looseEocd = offset;
      if (offset + 22 + tailView.getUint16(offset + 20, true) === tail.length) {
        eocd = offset;
        break;
      }
    }
    if (eocd < 0) eocd = looseEocd; // trailing bytes after the archive
    if (eocd < 0) {
      throw new Error('Invalid ZIP archive: End of Central Directory signature not found.');
    }

    let totalEntries = tailView.getUint16(eocd + 10, true);
    let cdSize = tailView.getUint32(eocd + 12, true);
    let cdOffset = tailView.getUint32(eocd + 16, true);

    if (totalEntries === 0xffff || cdSize === U32_MAX || cdOffset === U32_MAX) {
      const locator = eocd - 20;
      if (locator < 0 || tailView.getUint32(locator, true) !== EOCD64_LOCATOR_SIG) {
        throw new Error('Invalid ZIP64 archive: locator not found.');
      }
      const eocd64Offset = Number(tailView.getBigUint64(locator + 8, true));
      const record = viewOf(await ZipArchive.readRange(source, eocd64Offset, eocd64Offset + 56));
      if (record.byteLength < 56 || record.getUint32(0, true) !== EOCD64_SIG) {
        throw new Error('Invalid ZIP64 archive: directory record not found.');
      }
      totalEntries = Number(record.getBigUint64(32, true));
      cdSize = Number(record.getBigUint64(40, true));
      cdOffset = Number(record.getBigUint64(48, true));
    }

    if (cdOffset + cdSize > source.size) {
      throw new Error('Corrupted ZIP archive: Central Directory extends past end of file.');
    }

    const cd = await ZipArchive.readRange(source, cdOffset, cdOffset + cdSize);
    const view = viewOf(cd);
    const list: ZipEntry[] = [];
    let cursor = 0;

    for (let i = 0; i < totalEntries && cursor + 46 <= cd.length; i += 1) {
      if (view.getUint32(cursor, true) !== CD_SIG) break;
      const flags = view.getUint16(cursor + 8, true);
      const nameLen = view.getUint16(cursor + 28, true);
      const extraLen = view.getUint16(cursor + 30, true);
      const commentLen = view.getUint16(cursor + 32, true);
      const nameEnd = cursor + 46 + nameLen;
      const extraEnd = nameEnd + extraLen;
      if (extraEnd > cd.length) break;

      let compressedSize = view.getUint32(cursor + 20, true);
      let uncompressedSize = view.getUint32(cursor + 24, true);
      let localHeaderOffset = view.getUint32(cursor + 42, true);

      // ZIP64 extra field carries, in this order, only the values that overflowed
      for (let extra = nameEnd; extra + 4 <= extraEnd; ) {
        const size = view.getUint16(extra + 2, true);
        if (view.getUint16(extra, true) === 0x0001) {
          let at = extra + 4;
          const limit = Math.min(extraEnd, at + size);
          const next = () => {
            if (at + 8 > limit) throw new Error('Corrupted ZIP64 entry.');
            const value = Number(view.getBigUint64(at, true));
            at += 8;
            return value;
          };
          if (uncompressedSize === U32_MAX) uncompressedSize = next();
          if (compressedSize === U32_MAX) compressedSize = next();
          if (localHeaderOffset === U32_MAX) localHeaderOffset = next();
          break;
        }
        extra += 4 + size;
      }

      const name = decodeEntryName(cd.subarray(cursor + 46, nameEnd), flags);
      list.push({
        name,
        compressionMethod: view.getUint16(cursor + 10, true),
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
        isDirectory: name.endsWith('/'),
        isEncrypted: (flags & ENCRYPTED_FLAG) !== 0,
      });

      cursor = extraEnd + commentLen;
    }

    return list;
  }

  findEntry(fileName: string): ZipEntry | undefined {
    const target = normalizeEntryName(fileName);
    return this.byPath.get(target) ?? this.byBase.get(baseName(target));
  }

  /** The entry's stored bytes as a slice of the original file, still compressed. */
  private async storedSlice(entry: ZipEntry): Promise<Blob> {
    if (entry.isEncrypted) {
      throw new Error(`ZIP entry "${entry.name}" is password protected.`);
    }
    const off = entry.localHeaderOffset;
    const header = viewOf(await ZipArchive.readRange(this.source, off, off + 30));
    if (header.byteLength < 30 || header.getUint32(0, true) !== LOCAL_SIG) {
      throw new Error(`Invalid local header for ZIP entry "${entry.name}".`);
    }
    const dataStart = off + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    const dataEnd = dataStart + entry.compressedSize;
    if (dataEnd > this.source.size) {
      throw new Error(`Compressed data for "${entry.name}" extends past end of file.`);
    }
    return this.source.slice(dataStart, dataEnd);
  }

  private async contentStream(entry: ZipEntry): Promise<ReadableStream<Uint8Array>> {
    const stored = await this.storedSlice(entry);
    if (entry.compressionMethod === 0) return stored.stream();
    if (entry.compressionMethod !== 8) {
      throw new Error(`Unsupported ZIP compression method (${entry.compressionMethod}) for "${entry.name}".`);
    }
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream("deflate-raw") is unavailable in this environment.');
    }
    return stored.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  }

  async extractBytes(entry: ZipEntry): Promise<Uint8Array> {
    if (entry.isDirectory) return new Uint8Array(0);
    const stream = await this.contentStream(entry);
    return new Uint8Array(await new Response(stream as ReadableStream<Uint8Array<ArrayBuffer>>).arrayBuffer());
  }

  async extractBlob(entry: ZipEntry, mimeType: string): Promise<Blob> {
    if (entry.compressionMethod === 0) {
      const stored = await this.storedSlice(entry);
      return stored.slice(0, stored.size, mimeType);
    }
    return new Blob([Uint8Array.from(await this.extractBytes(entry))], { type: mimeType });
  }

  /** First bytes only, without unpacking the rest. */
  async readHead(entry: ZipEntry, length: number): Promise<Uint8Array> {
    const reader = (await this.contentStream(entry)).getReader();
    const head = new Uint8Array(length);
    let filled = 0;
    try {
      while (filled < length) {
        const { done, value } = await reader.read();
        if (done) break;
        const part = value.subarray(0, length - filled);
        head.set(part, filled);
        filled += part.length;
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    return head.subarray(0, filled);
  }

  async extractText(entry: ZipEntry): Promise<string> {
    return utf8Decoder.decode(await this.extractBytes(entry));
  }
}

export function readZipArchive(input: Blob | ArrayBuffer | Uint8Array): Promise<ZipArchive> {
  return ZipArchive.open(input instanceof Blob ? input : new Blob([input instanceof Uint8Array ? Uint8Array.from(input) : input]));
}
