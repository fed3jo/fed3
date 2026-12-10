export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'heic' | 'avif' | 'tiff' | 'other';

export type MetadataDetailKey =
  | 'software'
  | 'lens'
  | 'exposure'
  | 'aperture'
  | 'iso'
  | 'focalLength'
  | 'altitude'
  | 'gpsTime'
  | 'timeZone'
  | 'serial'
  | 'owner'
  | 'copyright'
  | 'description'
  | 'comment';

export type ExifInspection = {
  format: ImageFormat;
  hasExif: boolean;
  hasGps: boolean;
  /** The photo has a GPS block whose coordinates were blanked: a phone or browser hid them on the way here. */
  gpsRedacted: boolean;
  make: string | null;
  model: string | null;
  software: string | null;
  dateTimeOriginal: string | null;
  latitude: number | null;
  longitude: number | null;
  orientation: number | null;
  details: Array<{ key: MetadataDetailKey; value: string }>;
  metadataSegments: string[];
  originalBytes: number;
};

type Found = {
  hasExif: boolean;
  gpsRedacted: boolean;
  make: string | null;
  model: string | null;
  dateTimeOriginal: string | null;
  latitude: number | null;
  longitude: number | null;
  orientation: number | null;
  details: Map<MetadataDetailKey, string>;
  segments: string[];
};

const utf8 = new TextDecoder('utf-8');
const latin1 = new TextDecoder('latin1');

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const tagAt = (bytes: Uint8Array, at: number, length = 4) => latin1.decode(bytes.subarray(at, at + length));

/* ---------- TIFF / EXIF ---------- */

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 13: 4 };

type Tag = { type: number; count: number; at: number; bytes: Uint8Array };
type Tiff = { bytes: Uint8Array; view: DataView; little: boolean };

function openTiff(bytes: Uint8Array): Tiff | null {
  if (bytes.length < 8) return null;
  const order = tagAt(bytes, 0, 2);
  if (order !== 'II' && order !== 'MM') return null;
  const view = viewOf(bytes);
  const little = order === 'II';
  return view.getUint16(2, little) === 42 ? { bytes, view, little } : null;
}

function readIfd({ bytes, view, little }: Tiff, offset: number): Map<number, Tag> {
  const tags = new Map<number, Tag>();
  if (offset < 8 || offset + 2 > bytes.length) return tags;
  const count = view.getUint16(offset, little);
  for (let i = 0; i < count; i += 1) {
    const entry = offset + 2 + i * 12;
    if (entry + 12 > bytes.length) break;
    const type = view.getUint16(entry + 2, little);
    const valueCount = view.getUint32(entry + 4, little);
    const size = (TYPE_SIZE[type] ?? 0) * valueCount;
    if (size === 0) continue;
    const at = size <= 4 ? entry + 8 : view.getUint32(entry + 8, little);
    if (at + size > bytes.length) continue;
    tags.set(view.getUint16(entry, little), { type, count: valueCount, at, bytes: bytes.subarray(at, at + size) });
  }
  return tags;
}

function tagText(tag: Tag | undefined): string | null {
  if (!tag) return null;
  const end = tag.bytes.indexOf(0);
  return utf8.decode(end < 0 ? tag.bytes : tag.bytes.subarray(0, end)).trim() || null;
}

function tagNumber({ view, little }: Tiff, tag: Tag | undefined, index = 0): number | null {
  if (!tag || index >= tag.count) return null;
  const at = tag.at + index * TYPE_SIZE[tag.type];
  switch (tag.type) {
    case 1:
      return view.getUint8(at);
    case 3:
      return view.getUint16(at, little);
    case 4:
    case 13:
      return view.getUint32(at, little);
    case 9:
      return view.getInt32(at, little);
    case 5:
    case 10: {
      const den = tag.type === 5 ? view.getUint32(at + 4, little) : view.getInt32(at + 4, little);
      if (den === 0) return null;
      return (tag.type === 5 ? view.getUint32(at, little) : view.getInt32(at, little)) / den;
    }
    default:
      return null;
  }
}

function toCoordinate(value: number, ref: string | null | undefined, limit: number): number | null {
  if (!Number.isFinite(value) || Math.abs(value) > limit) return null;
  return Number((/^[SW]/i.test(ref ?? '') ? -value : value).toFixed(6));
}

/** Exactly 0,0 is what a blanked GPS block reads as, not a place anyone takes photos. */
function setLocation(found: Found, latitude: number | null, longitude: number | null): boolean {
  if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) return false;
  if (found.latitude === null) {
    found.latitude = latitude;
    found.longitude = longitude;
  }
  return true;
}

function note(found: Found, key: MetadataDetailKey, value: string | null) {
  if (value && !found.details.has(key)) found.details.set(key, value);
}

const trimNumber = (value: number, digits: number) => String(Number(value.toFixed(digits)));

/** Returns false when the block holds nothing beyond the rotation flag, which says nothing about the person. */
function readExif(bytes: Uint8Array, found: Found): boolean {
  const tiff = openTiff(bytes);
  if (!tiff) return false;
  const num = (tag: Tag | undefined, index = 0) => tagNumber(tiff, tag, index);

  const ifd0 = readIfd(tiff, tiff.view.getUint32(4, tiff.little));
  found.orientation ??= num(ifd0.get(0x0112));
  if (Array.from(ifd0.keys()).every(tag => tag === 0x0112)) return false;

  const exif = readIfd(tiff, num(ifd0.get(0x8769)) ?? 0);
  const gps = readIfd(tiff, num(ifd0.get(0x8825)) ?? 0);

  found.hasExif = true;
  found.make ??= tagText(ifd0.get(0x010f));
  found.model ??= tagText(ifd0.get(0x0110));
  const date = [exif.get(0x9003), exif.get(0x9004), ifd0.get(0x0132)].map(tagText).find(d => d && /[1-9]/.test(d));
  found.dateTimeOriginal ??= date ?? null;

  note(found, 'software', tagText(ifd0.get(0x0131)));
  note(found, 'lens', [tagText(exif.get(0xa433)), tagText(exif.get(0xa434))].filter(Boolean).join(' ') || null);
  const exposure = num(exif.get(0x829a));
  if (exposure) note(found, 'exposure', exposure >= 0.3 ? `${trimNumber(exposure, 1)} s` : `1/${Math.round(1 / exposure)} s`);
  const aperture = num(exif.get(0x829d));
  if (aperture) note(found, 'aperture', `f/${trimNumber(aperture, 2)}`);
  const iso = num(exif.get(0x8827));
  if (iso) note(found, 'iso', String(iso));
  const focal = num(exif.get(0x920a));
  if (focal) note(found, 'focalLength', `${trimNumber(focal, 2)} mm`);
  note(found, 'timeZone', tagText(exif.get(0x9011)) ?? tagText(exif.get(0x9010)));
  note(found, 'serial', [tagText(exif.get(0xa431)), tagText(exif.get(0xa435))].filter(Boolean).join(' · ') || null);
  note(found, 'owner', tagText(exif.get(0xa430)) ?? tagText(ifd0.get(0x013b)));
  note(found, 'copyright', tagText(ifd0.get(0x8298)));
  note(found, 'description', tagText(ifd0.get(0x010e)));
  const comment = exif.get(0x9286);
  if (comment && /^(ASCII|UNICODE)/.test(tagAt(comment.bytes, 0, 8))) {
    const body = comment.bytes.subarray(8);
    const decoder = tagAt(comment.bytes, 0, 7) === 'UNICODE' ? new TextDecoder(tiff.little ? 'utf-16le' : 'utf-16be') : utf8;
    note(found, 'comment', decoder.decode(body).replace(/\0/g, '').trim().slice(0, 500) || null);
  }

  if (gps.size > 0) {
    const coordinate = (refTag: number, valueTag: number, limit: number) => {
      const parts = [0, 1, 2].map(i => num(gps.get(valueTag), i));
      if (parts[0] === null) return null;
      return toCoordinate(parts[0] + (parts[1] ?? 0) / 60 + (parts[2] ?? 0) / 3600, tagText(gps.get(refTag)), limit);
    };
    if (setLocation(found, coordinate(1, 2, 90), coordinate(3, 4, 180))) {
      const altitude = num(gps.get(6));
      if (altitude !== null) note(found, 'altitude', `${num(gps.get(5)) === 1 ? '-' : ''}${trimNumber(altitude, 1)} m`);
      const clock = [0, 1, 2].map(i => num(gps.get(7), i));
      const day = tagText(gps.get(0x1d));
      if (day && clock.every(part => part !== null)) {
        const time = clock.map(part => String(Math.floor(part!)).padStart(2, '0')).join(':');
        note(found, 'gpsTime', `${day.replace(/:/g, '-')} ${time} UTC`);
      }
    } else if (gps.has(1) || gps.has(2) || gps.has(3) || gps.has(4)) {
      found.gpsRedacted = true;
    }
  }
  return true;
}

/* ---------- XMP ---------- */

function readXmp(text: string, found: Found): boolean {
  if (!/<(?:x:xmpmeta|rdf:RDF|\?xpacket)/.test(text)) return false;
  const pick = (name: string): string | null => {
    const match = text.match(new RegExp(`(?:^|[\\s<])${name}(?:\\s*=\\s*["']([^"']+)["']|[^>]*>\\s*([^<]+?)\\s*<)`));
    return match ? (match[1] ?? match[2]).trim() || null : null;
  };
  const coordinate = (raw: string | null, limit: number): number | null => {
    // "31,57.234N", "31,57,14N" or plain decimal degrees
    const match = raw?.match(/^(-?[\d.]+)(?:,([\d.]+))?(?:,([\d.]+))?\s*([NSEW])?$/i);
    if (!match) return null;
    return toCoordinate(Number(match[1]) + Number(match[2] ?? 0) / 60 + Number(match[3] ?? 0) / 3600, match[4], limit);
  };

  found.make ??= pick('tiff:Make');
  found.model ??= pick('tiff:Model');
  found.dateTimeOriginal ??= pick('exif:DateTimeOriginal') ?? pick('photoshop:DateCreated') ?? pick('xmp:CreateDate');
  setLocation(found, coordinate(pick('exif:GPSLatitude'), 90), coordinate(pick('exif:GPSLongitude'), 180));
  note(found, 'software', pick('xmp:CreatorTool'));
  note(found, 'lens', pick('aux:Lens'));
  note(found, 'serial', pick('aux:SerialNumber'));
  note(found, 'owner', pick('aux:OwnerName'));
  return true;
}

/* ---------- JPEG ---------- */

type JpegPart = { marker: number; start: number; dataStart: number; end: number };

/** Walks every segment, including those between progressive scans, and finds where the main picture really ends. */
function walkJpeg(bytes: Uint8Array): { parts: JpegPart[]; end: number } {
  const view = viewOf(bytes);
  const parts: JpegPart[] = [];
  let at = 2;
  while (at + 2 <= bytes.length) {
    const start = at;
    if (bytes[at] !== 0xff) break;
    while (at < bytes.length && bytes[at] === 0xff) at += 1;
    if (at >= bytes.length) break;
    const marker = bytes[at];
    at += 1;
    if (marker === 0xd9) return { parts, end: at };
    if ((marker >= 0xd0 && marker <= 0xd8) || marker === 0x01) {
      parts.push({ marker, start, dataStart: at, end: at });
      continue;
    }
    if (at + 2 > bytes.length) break;
    const length = view.getUint16(at, false);
    let end = at + length;
    if (length < 2 || end > bytes.length) break;
    if (marker === 0xda) {
      // Compressed picture data runs until a marker that is neither a stuffed zero nor a restart
      for (;;) {
        const ff = bytes.indexOf(0xff, end);
        if (ff < 0 || ff + 1 >= bytes.length) {
          end = bytes.length;
          break;
        }
        const next = bytes[ff + 1];
        if (next !== 0x00 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) {
          end = ff;
          break;
        }
        end = next === 0xff ? ff + 1 : ff + 2;
      }
    }
    parts.push({ marker, start, dataStart: at + 2, end });
    at = end;
  }
  // Damaged or cut-off file: whatever follows the last readable segment still belongs to the picture
  return { parts, end: bytes.length };
}

function jpegPartName(bytes: Uint8Array, { marker, dataStart }: JpegPart): string | null {
  if (marker === 0xe1) return tagAt(bytes, dataStart, 4) === 'Exif' ? 'APP1 (EXIF)' : 'APP1 (XMP)';
  if (marker === 0xe2) {
    if (tagAt(bytes, dataStart, 11) === 'ICC_PROFILE') return null; // colour profile, needed for correct colours
    return tagAt(bytes, dataStart, 3) === 'MPF' ? 'APP2 (MPF)' : 'APP2';
  }
  if (marker === 0xed) return 'APP13 (IPTC)';
  if (marker === 0xfe) return 'COM';
  if (marker === 0xe0 || marker === 0xee) return null; // JFIF and Adobe colour info
  return marker >= 0xe3 && marker <= 0xef ? `APP${marker - 0xe0}` : null;
}

const JPEG_TRAILER = 'After image (Motion Photo / vendor data)';

function inspectJpeg(bytes: Uint8Array, found: Found) {
  const { parts, end } = walkJpeg(bytes);
  for (const part of parts) {
    const name = jpegPartName(bytes, part);
    if (!name) continue;
    const data = bytes.subarray(part.dataStart, part.end);
    if (name === 'APP1 (EXIF)') {
      if (!readExif(data.subarray(6), found)) continue;
    } else if (name === 'APP1 (XMP)') {
      readXmp(utf8.decode(data), found);
    }
    if (!found.segments.includes(name)) found.segments.push(name);
  }
  if (end < bytes.length) found.segments.push(JPEG_TRAILER);
}

function orientationOnlyExif(orientation: number): Uint8Array {
  // APP1 "Exif" block with a single tag, so portrait photos stay upright without being recompressed
  return Uint8Array.from([
    0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
    0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

export function stripJpegMetadataLossless(buffer: ArrayBuffer | Uint8Array): Uint8Array {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('Not a valid JPEG file.');
  }
  const { parts, end } = walkJpeg(bytes);
  const { orientation } = inspectImageMetadata(bytes);
  const kept = parts.filter(part => !jpegPartName(bytes, part)).map(part => bytes.subarray(part.start, part.end));
  if (orientation !== null && orientation >= 2 && orientation <= 8) {
    kept.splice(parts[0]?.marker === 0xe0 ? 1 : 0, 0, orientationOnlyExif(orientation)); // JFIF has to stay first
  }
  const chunks = [bytes.subarray(0, 2), ...kept, bytes.subarray(parts.at(-1)?.end ?? 2, end)];
  return concat(chunks);
}

/* ---------- PNG ---------- */

const PNG_PRIVATE = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);

function walkPng(bytes: Uint8Array): Array<{ type: string; start: number; dataStart: number; dataEnd: number; end: number }> {
  const view = viewOf(bytes);
  const chunks = [];
  for (let at = 8; at + 12 <= bytes.length; ) {
    const dataStart = at + 8;
    const dataEnd = dataStart + view.getUint32(at, false);
    if (dataEnd + 4 > bytes.length) break;
    const type = tagAt(bytes, at + 4);
    chunks.push({ type, start: at, dataStart, dataEnd, end: dataEnd + 4 });
    at = dataEnd + 4;
    if (type === 'IEND') break;
  }
  return chunks;
}

function inspectPng(bytes: Uint8Array, found: Found) {
  for (const chunk of walkPng(bytes)) {
    if (!PNG_PRIVATE.has(chunk.type)) continue;
    const data = bytes.subarray(chunk.dataStart, chunk.dataEnd);
    if (chunk.type === 'eXIf') {
      if (readExif(data, found)) found.segments.push('PNG eXIf');
      continue;
    }
    if (chunk.type === 'tIME') {
      found.segments.push('PNG tIME');
      continue;
    }
    const keyword = latin1.decode(data.subarray(0, Math.max(0, data.indexOf(0))));
    found.segments.push(`PNG ${chunk.type}${keyword ? ` (${keyword})` : ''}`);
    if (chunk.type === 'zTXt') continue;
    const value = utf8.decode(data.subarray(keyword.length + 1));
    if (readXmp(value, found)) continue;
    if (chunk.type !== 'tEXt') continue;
    if (/^software$/i.test(keyword)) note(found, 'software', value.slice(0, 300));
    else if (/^(author|artist)$/i.test(keyword)) note(found, 'owner', value.slice(0, 300));
    else if (/^copyright$/i.test(keyword)) note(found, 'copyright', value.slice(0, 300));
    else if (/^(description|title)$/i.test(keyword)) note(found, 'description', value.slice(0, 500));
    else if (/^(comment|parameters|prompt)$/i.test(keyword)) note(found, 'comment', value.slice(0, 500));
    else if (/^(creation time|date:create)$/i.test(keyword)) found.dateTimeOriginal ??= value.trim() || null;
  }
}

function stripPng(bytes: Uint8Array): Uint8Array {
  return concat([
    bytes.subarray(0, 8),
    ...walkPng(bytes).filter(c => !PNG_PRIVATE.has(c.type)).map(c => bytes.subarray(c.start, c.end)),
  ]);
}

/* ---------- WebP ---------- */

function walkWebp(bytes: Uint8Array): Array<{ type: string; start: number; dataStart: number; dataEnd: number; end: number }> {
  const view = viewOf(bytes);
  const chunks = [];
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true);
    const dataEnd = at + 8 + size;
    if (dataEnd > bytes.length) break;
    const end = Math.min(bytes.length, dataEnd + (size % 2));
    chunks.push({ type: tagAt(bytes, at), start: at, dataStart: at + 8, dataEnd, end });
    at = end;
  }
  return chunks;
}

function inspectWebp(bytes: Uint8Array, found: Found) {
  for (const chunk of walkWebp(bytes)) {
    const data = bytes.subarray(chunk.dataStart, chunk.dataEnd);
    if (chunk.type === 'EXIF') {
      const body = tagAt(data, 0) === 'Exif' ? data.subarray(6) : data;
      if (readExif(body, found)) found.segments.push('WebP EXIF');
    } else if (chunk.type === 'XMP ') {
      readXmp(utf8.decode(data), found);
      found.segments.push('WebP XMP');
    }
  }
}

function stripWebp(bytes: Uint8Array): Uint8Array {
  const out = concat([
    bytes.subarray(0, 12),
    ...walkWebp(bytes).filter(c => c.type !== 'EXIF' && c.type !== 'XMP ').map(c => bytes.subarray(c.start, c.end)),
  ]);
  viewOf(out).setUint32(4, out.length - 8, true);
  if (tagAt(out, 12) === 'VP8X') out[20] &= ~0x0c; // "has EXIF" and "has XMP" flags
  return out;
}

/* ---------- HEIC / AVIF ---------- */

type Box = { type: string; start: number; dataStart: number; end: number };

function walkBoxes(bytes: Uint8Array, from: number, to: number): Box[] {
  const view = viewOf(bytes);
  const boxes: Box[] = [];
  for (let at = from; at + 8 <= to; ) {
    let size = view.getUint32(at, false);
    let header = 8;
    if (size === 1 && at + 16 <= to) {
      size = Number(view.getBigUint64(at + 8, false));
      header = 16;
    } else if (size === 0) {
      size = to - at;
    }
    if (size < header || at + size > to) break;
    boxes.push({ type: tagAt(bytes, at + 4), start: at, dataStart: at + header, end: at + size });
    at += size;
  }
  return boxes;
}

type HeifItem = { kind: 'exif' | 'xmp'; extents: Array<{ start: number; end: number }> };

function findHeifMetadata(bytes: Uint8Array): HeifItem[] {
  const view = viewOf(bytes);
  const meta = walkBoxes(bytes, 0, bytes.length).find(box => box.type === 'meta');
  if (!meta) return [];
  const boxes = walkBoxes(bytes, meta.dataStart + 4, meta.end);
  const iinf = boxes.find(box => box.type === 'iinf');
  const iloc = boxes.find(box => box.type === 'iloc');
  const idat = boxes.find(box => box.type === 'idat');
  if (!iinf || !iloc) return [];

  const kinds = new Map<number, HeifItem['kind']>();
  const listStart = iinf.dataStart + (bytes[iinf.dataStart] === 0 ? 6 : 8);
  for (const infe of walkBoxes(bytes, listStart, iinf.end)) {
    const version = bytes[infe.dataStart];
    if (infe.type !== 'infe' || version < 2) continue;
    let at = infe.dataStart + 4;
    const id = version === 2 ? view.getUint16(at, false) : view.getUint32(at, false);
    at += (version === 2 ? 2 : 4) + 2;
    const type = tagAt(bytes, at);
    if (type === 'Exif') kinds.set(id, 'exif');
    // "mime" items carry a name, then the content type
    else if (type === 'mime' && tagAt(bytes, at + 4, infe.end - at - 4).includes('application/rdf+xml')) kinds.set(id, 'xmp');
  }

  const items: HeifItem[] = [];
  const version = bytes[iloc.dataStart];
  let at = iloc.dataStart + 4;
  const uint = (size: number) => {
    const value = size === 0 ? 0 : size === 4 ? view.getUint32(at, false) : size === 8 ? Number(view.getBigUint64(at, false)) : view.getUint16(at, false);
    at += size;
    return value;
  };
  const offsetSize = bytes[at] >> 4;
  const lengthSize = bytes[at] & 15;
  const baseSize = bytes[at + 1] >> 4;
  const indexSize = version === 0 ? 0 : bytes[at + 1] & 15;
  at += 2;
  const count = uint(version < 2 ? 2 : 4);
  for (let i = 0; i < count && at < iloc.end; i += 1) {
    const id = uint(version < 2 ? 2 : 4);
    const method = version === 0 ? 0 : uint(2) & 15;
    at += 2; // data reference index
    const base = uint(baseSize) + (method === 1 ? (idat?.dataStart ?? Number.NaN) : 0);
    const extentCount = uint(2);
    const extents = [];
    for (let e = 0; e < extentCount; e += 1) {
      at += indexSize;
      const start = base + uint(offsetSize);
      extents.push({ start, end: start + uint(lengthSize) });
    }
    const kind = kinds.get(id);
    if (kind && method < 2 && extents.every(x => x.start >= 0 && x.end <= bytes.length)) items.push({ kind, extents });
  }
  return items;
}

const HEIF_ESSENTIAL = new Set(['ftyp', 'meta', 'mdat', 'moov', 'idat', 'free', 'skip', 'styp']);

/** Where the picture ends; Samsung and others append a video clip and private data after it. */
function heifImageEnd(bytes: Uint8Array): number {
  return walkBoxes(bytes, 0, bytes.length).filter(box => HEIF_ESSENTIAL.has(box.type)).at(-1)?.end ?? bytes.length;
}

function inspectHeif(bytes: Uint8Array, found: Found) {
  for (const { kind, extents } of findHeifMetadata(bytes)) {
    const data = concat(extents.map(x => bytes.subarray(x.start, x.end)));
    if (kind === 'exif') {
      if (data.length < 12) continue;
      const tiffStart = 4 + viewOf(data).getUint32(0, false);
      if (readExif(data.subarray(tiffStart), found)) found.segments.push('HEIF Exif');
    } else if (readXmp(utf8.decode(data), found)) {
      found.segments.push('HEIF XMP');
    }
  }
  if (heifImageEnd(bytes) < bytes.length) found.segments.push(JPEG_TRAILER);
}

/** Blanks the metadata in place. Nothing moves, so the picture is untouched and no HEVC decoder is needed. */
function stripHeif(bytes: Uint8Array): Uint8Array {
  const out = bytes.slice(0, heifImageEnd(bytes));
  // Offset field, then a valid TIFF header pointing at an empty directory
  const emptyExif = [0, 0, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8];
  for (const { kind, extents } of findHeifMetadata(bytes)) {
    for (const x of extents) out.fill(kind === 'xmp' ? 0x20 : 0, x.start, x.end);
    const first = extents[0];
    if (kind === 'exif' && first && first.end - first.start >= 18) out.set(emptyExif, first.start);
  }
  return out;
}

/* ---------- Public API ---------- */

export function detectImageFormat(bytes: Uint8Array): ImageFormat {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (bytes[0] === 0x89 && tagAt(bytes, 1, 3) === 'PNG') return 'png';
  if (tagAt(bytes, 0) === 'RIFF' && tagAt(bytes, 8) === 'WEBP') return 'webp';
  if (tagAt(bytes, 4) === 'ftyp') {
    const brands = tagAt(bytes, 8, Math.min(64, Math.max(0, viewOf(bytes).getUint32(0, false) - 8)));
    if (/avi[fs]/.test(brands)) return 'avif';
    if (/hei[cxms]|hev[cx]|mif1|msf1/.test(brands)) return 'heic';
  }
  if (openTiff(bytes)) return 'tiff';
  return 'other';
}

export function inspectImageMetadata(buffer: ArrayBuffer | Uint8Array): ExifInspection {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const format = detectImageFormat(bytes);
  const found: Found = {
    hasExif: false,
    gpsRedacted: false,
    make: null,
    model: null,
    dateTimeOriginal: null,
    latitude: null,
    longitude: null,
    orientation: null,
    details: new Map(),
    segments: [],
  };

  try {
    if (format === 'jpeg') inspectJpeg(bytes, found);
    else if (format === 'png') inspectPng(bytes, found);
    else if (format === 'webp') inspectWebp(bytes, found);
    else if (format === 'heic' || format === 'avif') inspectHeif(bytes, found);
    else if (format === 'tiff' && readExif(bytes, found)) found.segments.push('TIFF EXIF');
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    // Cut-off metadata: report what was readable before the damage
  }

  const hasGps = found.latitude !== null;
  return {
    format,
    hasExif: found.hasExif,
    hasGps,
    gpsRedacted: found.gpsRedacted && !hasGps,
    make: found.make,
    model: found.model,
    software: found.details.get('software') ?? null,
    dateTimeOriginal: found.dateTimeOriginal,
    latitude: found.latitude,
    longitude: found.longitude,
    orientation: found.orientation,
    details: Array.from(found.details, ([key, value]) => ({ key, value })),
    metadataSegments: found.segments,
    originalBytes: bytes.byteLength,
  };
}

export type FilenameClue = { app: 'whatsapp' | null; date: string | null };

/** Messaging apps wipe what is inside a photo, yet the file name often still gives away a date. */
export function readFilenameClue(name: string): FilenameClue {
  const whatsapp = /^(?:IMG|VID|STK)-\d{8}-WA\d+/i.test(name) || /^WhatsApp (?:Image|Video|صورة)/i.test(name);
  const match = name.match(
    /(?<!\d)((?:19|20)\d{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:(?:[-_ T]| at )(\d{1,2})[-_.:]?([0-5]\d)[-_.:]?([0-5]\d)(?!\d)(?:\s*([AP])M)?)?/i,
  );
  if (!match) return { app: whatsapp ? 'whatsapp' : null, date: null };
  let date = `${match[1]}-${match[2]}-${match[3]}`;
  if (match[4]) {
    let hour = Number(match[4]);
    if (match[7]) hour = (hour % 12) + (match[7].toUpperCase() === 'P' ? 12 : 0);
    if (hour < 24) date += ` ${String(hour).padStart(2, '0')}:${match[5]}:${match[6]}`;
  }
  return { app: whatsapp ? 'whatsapp' : null, date };
}

export type CleanMethod = 'lossless' | 'canvas-reencode';

async function reencode(file: File, format: ImageFormat): Promise<Blob> {
  // Drawing to a canvas keeps only pixels, already turned the right way up
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize Canvas 2D context.');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const type = format === 'webp' ? 'image/webp' : format === 'png' ? 'image/png' : 'image/jpeg';
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Canvas export failed.'))), type, 0.94);
  });
}

export async function cleanImageFile(file: File): Promise<{ blob: Blob; filename: string; method: CleanMethod }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { format, orientation } = inspectImageMetadata(bytes);
  const upright = orientation === null || orientation === 1;

  let clean: Uint8Array | null = null;
  if (format === 'jpeg') clean = stripJpegMetadataLossless(bytes);
  else if (format === 'heic' || format === 'avif') clean = stripHeif(bytes);
  else if (format === 'png' && upright) clean = stripPng(bytes);
  else if (format === 'webp' && upright) clean = stripWebp(bytes);

  const blob = clean
    ? new Blob([Uint8Array.from(clean)], { type: `image/${format}` })
    : await reencode(file, format);
  const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type.replace('image/', '');
  return {
    blob,
    filename: `photo-clean.${extension}`, // the original name often holds the capture date
    method: clean ? 'lossless' : 'canvas-reencode',
  };
}
