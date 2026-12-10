import { kindFromMime, mimeFromName } from './media-types';
import { normalizeEntryName } from './zip-reader';

export type WhatsAppAttachmentKind = 'image' | 'audio' | 'video' | 'document';

export type WhatsAppMessage = {
  id: number;
  timestampIso: string;
  unixSeconds: number;
  displayTime: string;
  sender: string | null;
  text: string;
  isSystem: boolean;
  attachmentName: string | null;
  attachmentKind: WhatsAppAttachmentKind | null;
  attachmentMime: string | null;
  /** WhatsApp wrote "<Media omitted>": the file was never part of the export. */
  mediaOmitted: boolean;
};

export type WhatsAppChat = {
  title: string;
  format: 'ios' | 'android' | 'mixed';
  participants: string[];
  messages: WhatsAppMessage[];
  attachmentNames: string[];
};

const BIDI_AND_NBSP = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const NARROW_SPACE = /[\u202f\u00a0]/g;

const DATE = String.raw`(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})`;
const TIME = String.raw`(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*(?:[AaPp]\.?\s?[Mm]\.?|صباحًا|مساءً|ص|م))?)`;

// iOS "[DD/MM/YYYY, HH:MM:SS AM/PM] Sender: Message" (or YYYY/MM/DD, Arabic ص/م and the Arabic comma)
const IOS_LINE_RE = new RegExp(String.raw`^\[${DATE}[,،\s]+${TIME}\]\s+(.+)$`);

// Android "DD/MM/YYYY, HH:MM - Sender: Message" (or MM/DD/YY, YYYY-MM-DD, Arabic ص/م and the Arabic comma)
const ANDROID_LINE_RE = new RegExp(String.raw`^${DATE}[,،\s]+${TIME}\s+[-–]\s+(.+)$`);

// iOS: "<attached: name.jpg>" in whatever language the phone uses
const IOS_ATTACHED_RE = /<[^<>:/\n]{2,40}:\s*([^<>/\n]+\.[a-z0-9]{0,8})\s*>/i;
// Android: "name.jpg (file attached)". The extension can be empty: "DOC-20251101-WA0208. (file attached)"
const ANDROID_ATTACHED_RE = /^\s*([^\n]+?)\s+\(([^()\n]{2,30})\)\s*$/m;
const ATTACHED_LABEL_RE = /^(?:file attached|الملف مرفق|ملف مرفق|تم إرفاق الملف)$/i;
const WHATSAPP_FILE_RE = /^(?:IMG|VID|PTT|AUD|STK|DOC)-\d{8}-WA\d+\.[a-z0-9]*$/i;

const OMITTED_RE =
  /^\s*(?:<[^<>\n]*(?:omitted|استبعاد الوسائط)[^<>\n]*>|(?:image|video|audio|sticker|gif|document|video note|contact card) omitted|تم استبعاد [^\n]{2,20})\s*$/im;

function cleanLine(raw: string): string {
  return raw.replace(BIDI_AND_NBSP, '').replace(NARROW_SPACE, ' ').replace(/\r$/, '');
}

/** Phones set to Arabic write ٣١/١/٢٠٢٥. The swap is one character for one, so positions stay valid. */
function toLatinDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 0xf));
}

function matchHeader(line: string): { ios: boolean; rawDate: string; rawTime: string; rest: string } | null {
  if (!/^\[?[\d٠-٩۰-۹]/.test(line)) return null;
  const latin = toLatinDigits(line);
  const iosMatch = latin.match(IOS_LINE_RE);
  const match = iosMatch ?? latin.match(ANDROID_LINE_RE);
  if (!match) return null;
  return {
    ios: iosMatch !== null,
    rawDate: match[1],
    rawTime: match[2],
    rest: line.slice(line.length - match[3].length),
  };
}

function classifyAttachment(name: string): WhatsAppAttachmentKind {
  return kindFromMime(mimeFromName(name));
}

function extractAttachmentName(
  text: string,
  archiveNames: ReadonlySet<string>,
): { attachmentName: string | null; cleanedText: string } {
  const without = (part: string) => text.replace(part, '').trim();

  const ios = text.match(IOS_ATTACHED_RE);
  if (ios) return { attachmentName: ios[1].trim(), cleanedText: without(ios[0]) };

  const android = text.match(ANDROID_ATTACHED_RE);
  if (android) {
    const name = android[1].trim();
    // Knowing the files that are really in the archive makes this work in any export language
    if (
      ATTACHED_LABEL_RE.test(android[2].trim()) ||
      WHATSAPP_FILE_RE.test(name) ||
      archiveNames.has(normalizeEntryName(name))
    ) {
      return { attachmentName: name, cleanedText: without(android[0]) };
    }
  }

  return { attachmentName: null, cleanedText: text };
}

function normalizeTwoDigitYear(year: number): number {
  if (year >= 100) return year;
  return year >= 70 ? 1900 + year : 2000 + year;
}

function parseDateTime(
  rawDate: string,
  rawTime: string,
  preferMonthFirst: boolean,
): { timestampIso: string; unixSeconds: number; displayTime: string } {
  const parts = rawDate.split(/[./-]/).map(p => Number.parseInt(p, 10));
  let year = 2026;
  let month = 1;
  let day = 1;

  if (parts.length === 3 && parts.every(n => !Number.isNaN(n))) {
    if (parts[0] > 31) {
      [year, month, day] = parts;
    } else if (preferMonthFirst) {
      [month, day, year] = parts;
    } else {
      [day, month, year] = parts;
    }
    year = normalizeTwoDigitYear(year);
  }

  const timeMatch = rawTime.trim().match(/^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(.*)$/);
  let hour = 0;
  let minute = 0;
  let second = 0;

  if (timeMatch) {
    hour = Number.parseInt(timeMatch[1], 10);
    minute = Number.parseInt(timeMatch[2], 10);
    second = timeMatch[3] ? Number.parseInt(timeMatch[3], 10) : 0;
    const meridiem = timeMatch[4].toLowerCase().replace(/[.\s]/g, '');
    if (meridiem === 'pm' || meridiem.startsWith('م')) {
      if (hour < 12) hour += 12;
    } else if (meridiem === 'am' || meridiem.startsWith('ص')) {
      if (hour === 12) hour = 0;
    }
  }

  const clampedMonth = Math.min(12, Math.max(1, month));
  const clampedDay = Math.min(31, Math.max(1, day));
  const dateObj = new Date(Date.UTC(year, clampedMonth - 1, clampedDay, hour, minute, second));
  const iso = Number.isNaN(dateObj.getTime()) ? '2026-01-01T00:00:00' : dateObj.toISOString().slice(0, 19);
  const unixSeconds = Number.isNaN(dateObj.getTime()) ? 0 : Math.floor(dateObj.getTime() / 1000);
  const displayTime = `${String(year).padStart(4, '0')}-${String(clampedMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return { timestampIso: iso, unixSeconds, displayTime };
}

function detectMonthFirst(rawDates: string[]): boolean {
  const parsed = rawDates.map(d => d.split(/[./-]/).map(Number));
  if (parsed.some(([a]) => a > 31)) return false; // year first
  if (parsed.some(([a]) => a > 12)) return false;
  if (parsed.some(([, b]) => b > 12)) return true;

  // Every date is ambiguous: an export is chronological, so the reading that jumps back less is right
  const backwardJumps = (monthAt: number, dayAt: number) => {
    let jumps = 0;
    let previous = -Infinity;
    for (const parts of parsed) {
      const value = parts[2] * 10_000 + parts[monthAt] * 100 + parts[dayAt];
      if (value < previous) jumps += 1;
      previous = value;
    }
    return jumps;
  };
  const monthFirst = backwardJumps(0, 1);
  const dayFirst = backwardJumps(1, 0);
  if (monthFirst !== dayFirst) return monthFirst < dayFirst;
  // "3/5/26" without zero padding is how US-English phones write it
  return rawDates.length > 0 && rawDates.every(d => /^[1-9]\d?\/[1-9]\d?\/\d{2}$/.test(d));
}

function splitSenderAndBody(rest: string): { sender: string | null; body: string; isSystem: boolean } {
  const colonIdx = rest.indexOf(': ');
  if (colonIdx > 0) {
    const candidate = rest.slice(0, colonIdx).trim();
    const body = rest.slice(colonIdx + 2);
    // Avoid treating system URLs or timestamps without sender as senders
    if (candidate.length > 0 && candidate.length <= 80 && !candidate.includes('http')) {
      return { sender: candidate, body, isSystem: false };
    }
  }
  return { sender: null, body: rest, isSystem: true };
}

export function parseWhatsAppChat(
  rawText: string,
  title = 'WhatsApp Chat',
  archiveFileNames: Iterable<string> = [],
): WhatsAppChat {
  const archiveNames = new Set(Array.from(archiveFileNames, name => normalizeEntryName(name.split('/').pop() ?? name)));

  let sawIos = false;
  let sawAndroid = false;

  const rawEntries: Array<{
    rawDate: string;
    rawTime: string;
    sender: string | null;
    lines: string[];
    isSystem: boolean;
  }> = [];

  for (const originalLine of rawText.split('\n')) {
    const line = cleanLine(originalLine);
    const header = matchHeader(line);

    if (header) {
      if (header.ios) sawIos = true;
      else sawAndroid = true;

      const { sender, body, isSystem } = splitSenderAndBody(header.rest);
      rawEntries.push({ rawDate: header.rawDate, rawTime: header.rawTime, sender, lines: [body], isSystem });
    } else if (rawEntries.length > 0) {
      rawEntries[rawEntries.length - 1].lines.push(line.trim() ? line : '');
    }
  }

  const preferMonthFirst = detectMonthFirst(rawEntries.map(entry => entry.rawDate));
  const participantsSet = new Set<string>();
  const attachmentsSet = new Set<string>();

  const messages: WhatsAppMessage[] = rawEntries.map((entry, idx) => {
    const combinedText = entry.lines.join('\n').trim();
    const { attachmentName, cleanedText } = extractAttachmentName(combinedText, archiveNames);
    const mediaOmitted = !entry.isSystem && !attachmentName && OMITTED_RE.test(combinedText);
    const attachmentKind = attachmentName ? classifyAttachment(attachmentName) : null;
    if (attachmentName) attachmentsSet.add(attachmentName);
    if (entry.sender && !entry.isSystem) participantsSet.add(entry.sender);

    const dt = parseDateTime(entry.rawDate, entry.rawTime, preferMonthFirst);
    return {
      id: idx + 1,
      timestampIso: dt.timestampIso,
      unixSeconds: dt.unixSeconds,
      displayTime: dt.displayTime,
      sender: entry.sender,
      text: mediaOmitted ? combinedText.replace(OMITTED_RE, '').trim() : cleanedText,
      isSystem: entry.isSystem,
      attachmentName,
      attachmentKind,
      attachmentMime: attachmentName ? mimeFromName(attachmentName) : null,
      mediaOmitted,
    };
  });

  const format: WhatsAppChat['format'] =
    sawIos && sawAndroid ? 'mixed' : sawIos ? 'ios' : 'android';

  return {
    title: title.replace(/\.(txt|zip)$/i, '').replace(/^(?:WhatsApp Chat (?:with |- )|(?:دردشة|محادثة) واتساب مع )/i, '') || 'WhatsApp Chat',
    format,
    participants: Array.from(participantsSet),
    messages,
    attachmentNames: Array.from(attachmentsSet),
  };
}

export function sampleWhatsAppChat(locale: 'ar' | 'en'): { filename: string; text: string } {
  if (locale === 'ar') {
    return {
      filename: 'عيلة أبو زيد — محادثة تجريبية.txt',
      text: [
        '10/03/2026, 9:14 ص - الرسائل والمكالمات محمية بتشفير تام بين الطرفين.',
        '10/03/2026, 9:15 ص - أم زيد: يسعد صباحكم جميعًا، وين صور جمعة العقبة الماضية؟',
        '10/03/2026, 9:17 ص - عمر: صباح النور يما، هسا برفعهم ع الجروب، ثواني.',
        '10/03/2026, 9:18 ص - عمر: <attached: aqaba-sunset-2026.jpg>',
        '10/03/2026, 9:20 ص - سارة: يا جماعة صرنا نخاف نخلي أرشيف العيلة وصورنا على سيرفرات شركات بتراقب الداتا.',
        '10/03/2026, 9:22 ص - عمر: مزبوط، نزلنا Signal للجروب الجديد.\nوالرسائل القديمة بنقدر نحفظها بخزنة مشفرة على جهازنا بكلمة سر، أو ننقلها لـ Signal على أندرويد.',
        '10/03/2026, 9:24 ص - أم زيد: ممتاز، المهم ما نضيع ذكرياتنا ولا صور الولاد.',
        '10/03/2026, 9:25 ص - سارة: جرّبنا أدوات الانتقال من Fed3 — كل إشي اشتغل جوا المتصفح بدون ما يطلع ولا بايت برا.',
      ].join('\n'),
    };
  }

  return {
    filename: 'Abuzaid Family — Sample Chat.txt',
    text: [
      '10/03/2026, 9:14 AM - Messages and calls are end-to-end encrypted.',
      '10/03/2026, 9:15 AM - Mom: Good morning everyone! Does anyone still have the photos from our Aqaba trip?',
      '10/03/2026, 9:17 AM - Omar: Morning! Dropping the sunset shot right here.',
      '10/03/2026, 9:18 AM - Omar: <attached: aqaba-sunset-2026.jpg>',
      '10/03/2026, 9:20 AM - Sara: Honestly we should move this group off Meta onto Signal before old family photos get buried.',
      '10/03/2026, 9:22 AM - Omar: Agreed — we opened the new Signal group.\nFor older chats, we can seal an offline encrypted HTML vault or import into Signal on Android via signalbackup-tools.',
      '10/03/2026, 9:24 AM - Mom: Love that. As long as our family memories stay intact and under our control.',
      '10/03/2026, 9:25 AM - Sara: Processed locally inside Transition Tools with zero server uploads.',
    ].join('\n'),
  };
}
