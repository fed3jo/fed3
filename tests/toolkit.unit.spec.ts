import { expect, test } from '@playwright/test';
import {
  decryptVaultEnvelope,
  encryptVaultPayload,
  extractEnvelopeFromVaultHtml,
  renderEncryptedVaultHtml,
} from '../lib/toolkit/encrypted-vault';
import { inspectImageMetadata, readFilenameClue, stripJpegMetadataLossless } from '../lib/toolkit/exif-cleaner';
import { buildSignalBackupCliCommand, buildSignalImportJson } from '../lib/toolkit/signal-json';
import { parseWhatsAppChat, sampleWhatsAppChat } from '../lib/toolkit/whatsapp-parser';
import { readZipArchive } from '../lib/toolkit/zip-reader';
import { buildTestZip } from './zip-fixture';

function buildSyntheticExifJpeg(): Uint8Array {
  const buf = new ArrayBuffer(512);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);
  const ascii = (off: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) bytes[off + i] = str.charCodeAt(i);
  };

  let p = 0;
  bytes[p++] = 0xff;
  bytes[p++] = 0xd8;
  bytes[p++] = 0xff;
  bytes[p++] = 0xe1;
  const app1LenPos = p;
  p += 2;
  ascii(p, 'Exif');
  bytes[p + 4] = 0;
  bytes[p + 5] = 0;
  p += 6;

  const tiff = p;
  ascii(tiff, 'MM');
  view.setUint16(tiff + 2, 42, false);
  view.setUint32(tiff + 4, 8, false);

  const ifd0 = tiff + 8;
  view.setUint16(ifd0, 4, false);
  let entry = ifd0 + 2;
  let dataCursor = ifd0 + 2 + 4 * 12 + 4;

  const writeAsciiTag = (tag: number, value: string) => {
    const full = `${value}\0`;
    view.setUint16(entry, tag, false);
    view.setUint16(entry + 2, 2, false);
    view.setUint32(entry + 4, full.length, false);
    view.setUint32(entry + 8, dataCursor - tiff, false);
    ascii(dataCursor, value);
    bytes[dataCursor + value.length] = 0;
    dataCursor += full.length + (full.length % 2);
    entry += 12;
  };

  writeAsciiTag(0x010f, 'PixelCorp');
  writeAsciiTag(0x0110, 'Pixel 9 Pro');
  writeAsciiTag(0x0132, '2026:12:10 12:00:00');

  const gpsIfdPos = dataCursor;
  view.setUint16(entry, 0x8825, false);
  view.setUint16(entry + 2, 4, false);
  view.setUint32(entry + 4, 1, false);
  view.setUint32(entry + 8, gpsIfdPos - tiff, false);
  entry += 12;
  view.setUint32(entry, 0, false);

  view.setUint16(gpsIfdPos, 4, false);
  let gpsEntry = gpsIfdPos + 2;
  let gpsData = gpsIfdPos + 2 + 4 * 12 + 4;

  const writeRef = (tag: number, ref: string) => {
    view.setUint16(gpsEntry, tag, false);
    view.setUint16(gpsEntry + 2, 2, false);
    view.setUint32(gpsEntry + 4, 2, false);
    ascii(gpsEntry + 8, ref);
    bytes[gpsEntry + 9] = 0;
    gpsEntry += 12;
  };
  const writeDms = (tag: number, deg: number, min: number, secNum: number, secDen: number) => {
    view.setUint16(gpsEntry, tag, false);
    view.setUint16(gpsEntry + 2, 5, false);
    view.setUint32(gpsEntry + 4, 3, false);
    view.setUint32(gpsEntry + 8, gpsData - tiff, false);
    view.setUint32(gpsData, deg, false);
    view.setUint32(gpsData + 4, 1, false);
    view.setUint32(gpsData + 8, min, false);
    view.setUint32(gpsData + 12, 1, false);
    view.setUint32(gpsData + 16, secNum, false);
    view.setUint32(gpsData + 20, secDen, false);
    gpsData += 24;
    gpsEntry += 12;
  };

  writeRef(0x0001, 'N');
  writeDms(0x0002, 31, 57, 1404, 100);
  writeRef(0x0003, 'E');
  writeDms(0x0004, 35, 54, 3816, 100);
  view.setUint32(gpsEntry, 0, false);

  const app1End = gpsData;
  view.setUint16(app1LenPos, app1End - app1LenPos, false);

  let tail = app1End;
  // SOS + payload + EOI
  bytes[tail++] = 0xff;
  bytes[tail++] = 0xda;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0x08;
  bytes[tail++] = 0x01;
  bytes[tail++] = 0x01;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0x3f;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0xaa;
  bytes[tail++] = 0xbb;
  bytes[tail++] = 0xff;
  bytes[tail++] = 0xd9;

  return bytes.subarray(0, tail);
}

test('whatsapp parser handles Android Arabic, iOS Bidi, multiline and attachments', () => {
  const androidRaw = [
    '\u200f15/03/2026, 9:05\u202fم - الرسائل مشفرة تماماً.',
    '\u200f15/03/2026, 9:06 م - ليلى: مرحبا بالجميع\nهذا سطر ثاني في نفس الرسالة',
    '15/03/2026, 9:07 م - طارق: IMG-20260315-WA0001.jpg (الملف مرفق)',
  ].join('\n');

  const parsedAndroid = parseWhatsAppChat(androidRaw, 'دردشة واتساب مع العيلة.txt');
  expect(parsedAndroid.format).toBe('android');
  expect(parsedAndroid.participants).toEqual(['ليلى', 'طارق']);
  expect(parsedAndroid.messages).toHaveLength(3);
  expect(parsedAndroid.messages[0].isSystem).toBe(true);
  expect(parsedAndroid.messages[1].text).toContain('هذا سطر ثاني');
  expect(parsedAndroid.messages[2].attachmentName).toBe('IMG-20260315-WA0001.jpg');
  expect(parsedAndroid.messages[2].attachmentKind).toBe('image');

  const iosRaw = [
    '[15/03/2026, 21:10:05] \u200eNoor: PTT-20260315.opus <attached: PTT-20260315.opus>',
    '[15/03/2026, 21:11:00] Omar: وصلني الصوت.',
  ].join('\n');
  const parsedIos = parseWhatsAppChat(iosRaw, '_chat.txt');
  expect(parsedIos.format).toBe('ios');
  expect(parsedIos.messages[0].attachmentKind).toBe('audio');
  expect(parsedIos.messages[1].sender).toBe('Omar');

  const sampleAr = parseWhatsAppChat(sampleWhatsAppChat('ar').text, sampleWhatsAppChat('ar').filename);
  expect(sampleAr.messages.length).toBeGreaterThanOrEqual(7);
  expect(sampleAr.participants.length).toBe(3);
});

test('zip reader extracts Store and Deflate UTF-8 Arabic entries cleanly', async () => {
  const sampleText = sampleWhatsAppChat('ar').text;
  const archiveBytes = buildTestZip([
    { name: '_chat.txt', content: new TextEncoder().encode(sampleText), compress: true },
    { name: 'صورة-العقبة.txt', content: new TextEncoder().encode('بيانات محلية'), compress: false },
  ]);

  const zip = await readZipArchive(archiveBytes);
  expect(zip.entries).toHaveLength(2);
  const chatEntry = zip.findEntry('_chat.txt');
  expect(chatEntry).toBeDefined();
  const extractedText = await zip.extractText(chatEntry!);
  expect(extractedText).toBe(sampleText);

  const arEntry = zip.findEntry('صورة-العقبة.txt');
  expect(arEntry).toBeDefined();
  expect(await zip.extractText(arEntry!)).toBe('بيانات محلية');
});

test('signal json builder outputs Telegram-compatible messages and CLI hint', () => {
  const chat = parseWhatsAppChat(
    [
      '10/03/2026, 9:15 AM - Omar: Hi!',
      '10/03/2026, 9:16 AM - Sara: <attached: voice-note.opus>',
      '10/03/2026, 9:17 AM - Omar: <attached: photo.jpg>',
    ].join('\n'),
    'Family Group',
  );
  const json = buildSignalImportJson(chat, { selfName: 'Omar' });
  expect(json.name).toBe('Family Group');
  expect(json.messages[0].from_id).toBe('user1000001');
  expect(json.messages[1].media_type).toBe('voice_message');
  expect(json.messages[2].photo).toBe('photo.jpg');

  const cli = buildSignalBackupCliCommand('sig.backup', 'result.json', 'Sara');
  expect(cli).toContain('--importjson "result.json"');
  expect(cli).toContain('--mapjsoncontacts "Sara=<RECIPIENT_ID>"');
  expect(cli).not.toContain('--setself');
});

test('encrypted HTML vault encrypts without leaking plaintext and decrypts roundtrip only with correct passphrase', async () => {
  const chat = parseWhatsAppChat(sampleWhatsAppChat('ar').text, 'أرشيف سري');
  const secretToken = 'Amman-Secret-Phrase-1999';
  const envelope = await encryptVaultPayload(
    {
      version: 2,
      locale: 'ar',
      exportedAt: '2026-12-10T12:00:00Z',
      selfName: 'عمر',
      chat,
      assets: {},
    },
    secretToken,
  );

  const html = renderEncryptedVaultHtml(envelope, 'ar', chat.title);
  expect(html).not.toContain('جمعة العقبة');
  expect(html).not.toContain(secretToken);

  const extracted = extractEnvelopeFromVaultHtml(html);
  const decrypted = await decryptVaultEnvelope(extracted, secretToken);
  expect(decrypted.chat.messages).toHaveLength(chat.messages.length);
  expect(decrypted.selfName).toBe('عمر');

  await expect(decryptVaultEnvelope(extracted, 'wrong-password')).rejects.toThrow();
});

test('exif inspector reads camera & GPS from JPEG and lossless stripper removes all metadata segments', () => {
  const rawJpeg = buildSyntheticExifJpeg();
  const before = inspectImageMetadata(rawJpeg);
  expect(before.format).toBe('jpeg');
  expect(before.hasExif).toBe(true);
  expect(before.hasGps).toBe(true);
  expect(before.make).toBe('PixelCorp');
  expect(before.model).toBe('Pixel 9 Pro');
  expect(before.latitude).toBeCloseTo(31.9539, 3);
  expect(before.longitude).toBeCloseTo(35.9106, 3);
  expect(before.metadataSegments).toContain('APP1 (EXIF)');

  const cleaned = stripJpegMetadataLossless(rawJpeg);
  expect(cleaned[0]).toBe(0xff);
  expect(cleaned[1]).toBe(0xd8);
  expect(cleaned[cleaned.length - 2]).toBe(0xff);
  expect(cleaned[cleaned.length - 1]).toBe(0xd9);

  const after = inspectImageMetadata(cleaned);
  expect(after.hasExif).toBe(false);
  expect(after.hasGps).toBe(false);
  expect(after.metadataSegments).toHaveLength(0);
});

test('whatsapp parser reads Arabic digits, nameless files and left-out media', () => {
  const arabic = parseWhatsAppChat('٣١/١/٢٠٢٥، ٨:٢٤ م - ليلى: الساعة ٨:٣٠\n١/٢/٢٠٢٥، ٩:٠٠ ص - طارق: تمام');
  expect(arabic.messages.map(m => m.displayTime)).toEqual(['2025-01-31 20:24', '2025-02-01 09:00']);
  expect(arabic.messages[0].text).toBe('الساعة ٨:٣٠');

  const chat = parseWhatsAppChat(
    [
      '1/31/25, 8:24\u202fPM - Omar: DOC-20251101-WA0208. (file attached)',
      '1/31/25, 8:25\u202fPM - Omar: My notes (1).docx (archivo adjunto)\nالتعليق',
      '1/31/25, 8:26\u202fPM - Omar: <Media omitted>',
      '1/31/25, 8:27\u202fPM - Omar: شفت الفيلم (حلو)',
    ].join('\n'),
    'x.txt',
    ['DOC-20251101-WA0208.', 'My notes (1).docx'],
  );
  expect(chat.messages.map(m => m.attachmentName)).toEqual(['DOC-20251101-WA0208.', 'My notes (1).docx', null, null]);
  expect(chat.messages[1].text).toBe('التعليق');
  expect(chat.messages[2]).toMatchObject({ mediaOmitted: true, text: '' });
  expect(chat.messages[3].text).toBe('شفت الفيلم (حلو)');
});

test('whatsapp parser settles ambiguous dates by the order of the chat', () => {
  const usPhone = parseWhatsAppChat('1/5/25, 1:00 PM - A: x\n1/9/25, 1:00 PM - A: x\n2/3/25, 1:00 PM - A: x');
  expect(usPhone.messages.map(m => m.displayTime.slice(0, 10))).toEqual(['2025-01-05', '2025-01-09', '2025-02-03']);
  const ukPhone = parseWhatsAppChat('05/01/2025, 13:00 - A: x\n09/01/2025, 13:00 - A: x\n03/02/2025, 13:00 - A: x');
  expect(ukPhone.messages.map(m => m.displayTime.slice(0, 10))).toEqual(['2025-01-05', '2025-01-09', '2025-02-03']);
});

test('photo cleaner drops data hidden after the picture and keeps a rotated photo upright', () => {
  const jpeg = buildSyntheticExifJpeg();
  const trailer = new TextEncoder().encode('ftyp-motion-photo-secret');
  const withTrailer = new Uint8Array(jpeg.length + trailer.length);
  withTrailer.set(jpeg);
  withTrailer.set(trailer, jpeg.length);
  expect(inspectImageMetadata(withTrailer).metadataSegments).toHaveLength(2);
  expect(new TextDecoder('latin1').decode(stripJpegMetadataLossless(withTrailer))).not.toContain('secret');

  // Turn the DateTime tag into Orientation = 6
  const rotated = Uint8Array.from(jpeg);
  const at = 12 + 8 + 2 + 2 * 12;
  rotated.set([0x01, 0x12, 0x00, 0x03, 0, 0, 0, 1, 0, 6, 0, 0], at);
  const cleaned = inspectImageMetadata(stripJpegMetadataLossless(rotated));
  expect(cleaned).toMatchObject({ orientation: 6, hasExif: false, hasGps: false, metadataSegments: [] });
});

test('photo inspector tells a blanked location apart from no location', () => {
  const jpeg = Uint8Array.from(buildSyntheticExifJpeg());
  // What Android does on pick: the coordinate values become zeros, the tags stay
  const end = jpeg.length - 14;
  jpeg.fill(0, end - 48, end);
  expect(inspectImageMetadata(jpeg)).toMatchObject({ hasGps: false, gpsRedacted: true, model: 'Pixel 9 Pro' });
});

test('filename clues', () => {
  expect(readFilenameClue('WhatsApp Image 2026-12-10 at 3.36.40 PM.jpeg')).toEqual({ app: 'whatsapp', date: '2026-12-10 15:36:40' });
  expect(readFilenameClue('IMG-20250211-WA0018.jpg')).toEqual({ app: 'whatsapp', date: '2025-02-11' });
  expect(readFilenameClue('20251101_180836.jpg')).toEqual({ app: null, date: '2025-11-01 18:08:36' });
  expect(readFilenameClue('IMG_1135.PNG')).toEqual({ app: null, date: null });
});
