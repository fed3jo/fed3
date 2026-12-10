export type PixelSize = { width: number; height: number };

/** Width and height from the header of a JPEG, PNG, GIF or WebP, without decoding the picture. */
export function readImageSize(data: Uint8Array): PixelSize | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const ascii = (start: number, length: number) => String.fromCharCode(...data.subarray(start, start + length));
  const valid = (width: number, height: number) => (width > 0 && height > 0 ? { width, height } : null);

  if (data.length >= 24 && ascii(1, 3) === 'PNG') return valid(view.getUint32(16), view.getUint32(20));
  if (data.length >= 10 && ascii(0, 4) === 'GIF8') return valid(view.getUint16(6, true), view.getUint16(8, true));

  if (data.length >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    const chunk = ascii(12, 4);
    if (chunk === 'VP8X') {
      const uint24 = (at: number) => data[at] | (data[at + 1] << 8) | (data[at + 2] << 16);
      return valid(uint24(24) + 1, uint24(27) + 1);
    }
    if (chunk === 'VP8L') {
      const bits = view.getUint32(21, true);
      return valid((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
    }
    if (chunk === 'VP8 ') return valid(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
    return null;
  }

  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < data.length) {
    if (data[offset] !== 0xff) return null;
    const marker = data[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // SOF0-SOF15 hold the size; C4, C8 and CC share the range but mean something else
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return valid(view.getUint16(offset + 7), view.getUint16(offset + 5));
    }
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}
