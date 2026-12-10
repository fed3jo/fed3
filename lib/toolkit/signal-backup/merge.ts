/** Adds a one-to-one WhatsApp chat to the frames of a Signal backup. */

import { readImageSize } from '../image-size';
import { sniffMime, UNKNOWN_MIME } from '../media-types';
import type { WhatsAppChat, WhatsAppMessage } from '../whatsapp-parser';
import { localMediaName, randomBytes, sealMedia, sha256 } from './container';
import { FRAME, indexBackup, ITEM, itemSignature, type SignalContact, type SignalItem } from './frames';
import { getMessage, getUint, ProtoWriter, readFields, type Bytes } from './proto';

const VOICE_MESSAGE = 1;
const BORDERLESS = 2;

export type MergeOptions = {
  chat: WhatsAppChat;
  contact: SignalContact;
  /** The WhatsApp sender name that is the owner of the Signal backup. */
  selfName: string;
  /** Time zone of the phone that exported the chat: WhatsApp writes local time without saying which. */
  timeZone: string;
  hasMedia: (attachmentName: string) => boolean;
  loadMedia: (attachmentName: string) => Promise<Bytes>;
  storeMedia: (mediaName: string, sealed: Bytes) => Promise<void>;
  onProgress?: (done: number, total: number) => void;
};

export type MergeResult = {
  frames: Bytes[];
  /** Media this merge added. The caller appends them to the snapshot's `files` list. */
  mediaNames: string[];
  added: number;
  addedMedia: number;
  /** Already there from an earlier merge. */
  skippedDuplicates: number;
  /** WhatsApp's own notices, such as "messages are end-to-end encrypted". */
  skippedSystem: number;
  /** WhatsApp exported only a name and a time: usually view-once media. */
  skippedEmpty: number;
  omittedMedia: number;
  missingFiles: string[];
  firstDate: number;
  lastDate: number;
};

export class MergeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MergeInputError';
  }
}

/** Turns a wall-clock time, stored as if it were UTC, into the real moment in `timeZone`. */
export function wallClockToUtc(wallClockMs: number, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const offsetAt = (utc: number) => {
    const part = Object.fromEntries(formatter.formatToParts(utc).map(p => [p.type, Number(p.value)]));
    return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - utc;
  };
  // The second pass settles times close to a daylight-saving change
  const guess = wallClockMs - offsetAt(wallClockMs);
  return wallClockMs - offsetAt(guess);
}

type PreparedMedia = { pointer: ProtoWriter; flag: number };

function attachmentFlag(name: string, mime: string): number {
  if (mime.startsWith('audio/') && (/^PTT-/i.test(name) || /\.opus$/i.test(name))) return VOICE_MESSAGE;
  if (mime === 'image/webp' && /^(?:STK-|.*sticker)/i.test(name)) return BORDERLESS;
  return 0;
}

export async function mergeWhatsAppChat(frames: readonly Bytes[], options: MergeOptions): Promise<MergeResult> {
  const { chat, contact, selfName, timeZone } = options;
  if (!contact.hasAci && !contact.e164) {
    throw new MergeInputError('This Signal contact has neither an account nor a phone number');
  }
  const others = chat.participants.filter(name => name !== selfName);
  if (others.length !== 1 || !chat.participants.includes(selfName)) {
    throw new MergeInputError('Only a chat between two people can be merged');
  }

  const index = indexBackup(frames);
  let chatId = index.chats.find(c => c.recipientId === contact.recipientId)?.chatId;
  let newChatFrame: Bytes | null = null;
  if (chatId === undefined) {
    chatId = index.chats.reduce((max, c) => (c.chatId > max ? c.chatId : max), 0n) + 1n;
    const newChat = new ProtoWriter().uint(1, chatId).uint(2, contact.recipientId).uint(10, 1);
    newChatFrame = new ProtoWriter().message(FRAME.chat, newChat).finish();
  }

  const existing = new Map<number, Set<string>>();
  for (const item of index.items) {
    if (item.chatId !== chatId) continue;
    const at = Number(item.dateSent);
    existing.set(at, (existing.get(at) ?? new Set()).add(itemSignature(item.frame)));
  }

  const result: MergeResult = {
    frames: [],
    mediaNames: [],
    added: 0,
    addedMedia: 0,
    skippedDuplicates: 0,
    skippedSystem: 0,
    skippedEmpty: 0,
    omittedMedia: 0,
    missingFiles: [],
    firstDate: 0,
    lastDate: 0,
  };
  // The same picture sent twice is stored once, as Signal itself does
  const keysByHash = new Map<string, { key: Bytes; localKey: Bytes }>();

  async function prepareMedia(message: WhatsAppMessage, name: string): Promise<PreparedMedia> {
    const data = await options.loadMedia(name);
    const mime =
      message.attachmentMime && message.attachmentMime !== UNKNOWN_MIME
        ? message.attachmentMime
        : (sniffMime(data.subarray(0, 64)) ?? UNKNOWN_MIME);

    const plaintextHash = await sha256(data);
    const hashId = plaintextHash.join();
    let keys = keysByHash.get(hashId);
    if (!keys) {
      keys = { key: randomBytes(64), localKey: randomBytes(64) };
      keysByHash.set(hashId, keys);
      const mediaName = await localMediaName(plaintextHash, keys.localKey);
      await options.storeMedia(mediaName, await sealMedia(data, keys.localKey));
      result.mediaNames.push(mediaName);
    }

    const locator = new ProtoWriter()
      .bytes(1, keys.key)
      .uint(3, data.length)
      .bytes(9, keys.localKey)
      .bytes(10, plaintextHash);
    const pointer = new ProtoWriter().string(4, mime).string(7, name);
    const size = mime.startsWith('image/') ? readImageSize(data) : null;
    if (size) pointer.uint(8, size.width).uint(9, size.height);
    return { pointer: pointer.message(13, locator), flag: attachmentFlag(name, mime) };
  }

  const claimed = new Set<number>();
  const newItems: SignalItem[] = [];
  let lastReceived = 0;

  for (const [position, message] of chat.messages.entries()) {
    options.onProgress?.(position, chat.messages.length);
    if (message.isSystem || !message.sender) {
      result.skippedSystem += 1;
      continue;
    }
    if (message.unixSeconds <= 0) throw new MergeInputError(`Unreadable date on message ${message.id}`);

    const outgoing = message.sender === selfName;
    const authorId = outgoing ? index.selfId : contact.recipientId;
    let body = message.text.trim();
    if (message.mediaOmitted) {
      // The file was never in the export. Keep the trace of it, in WhatsApp's own words
      result.omittedMedia += 1;
      body = ['<Media omitted>', body].filter(Boolean).join('\n');
    }
    const attachmentName = message.attachmentName && options.hasMedia(message.attachmentName) ? message.attachmentName : null;
    if (message.attachmentName && !attachmentName) {
      result.missingFiles.push(message.attachmentName);
      body = [message.attachmentName, body].filter(Boolean).join('\n');
    }
    if (!body && !attachmentName) {
      result.skippedEmpty += 1;
      continue;
    }

    // WhatsApp gives minutes, while Signal silently drops two messages sent at the same millisecond:
    // messages that share a moment are spread one millisecond apart, in their original order.
    const signature = JSON.stringify([String(authorId), body, attachmentName ? [attachmentName] : []]);
    let dateSent = wallClockToUtc(message.unixSeconds * 1000, timeZone);
    while (claimed.has(dateSent) || (existing.has(dateSent) && !existing.get(dateSent)?.has(signature))) dateSent += 1;
    claimed.add(dateSent);
    const dateReceived = Math.max(dateSent, lastReceived + 1);
    lastReceived = dateReceived;
    if (existing.has(dateSent)) {
      result.skippedDuplicates += 1;
      continue;
    }

    const standard = new ProtoWriter();
    if (body) standard.message(2, new ProtoWriter().string(1, body));
    if (attachmentName) {
      const media = await prepareMedia(message, attachmentName);
      const attachment = new ProtoWriter().message(1, media.pointer);
      if (media.flag) attachment.uint(2, media.flag);
      standard.message(3, attachment.uint(3, 1));
      result.addedMedia += 1;
    }

    const item = new ProtoWriter().uint(ITEM.chatId, chatId).uint(ITEM.authorId, authorId).uint(ITEM.dateSent, dateSent);
    if (outgoing) {
      // "Sent" is all the export proves. It says nothing about delivery or reading
      const status = new ProtoWriter().uint(1, contact.recipientId).uint(2, dateSent).message(4, new ProtoWriter());
      item.message(ITEM.outgoing, new ProtoWriter().message(1, status).uint(2, dateReceived));
    } else {
      item.message(ITEM.incoming, new ProtoWriter().uint(1, dateReceived).uint(2, dateSent).uint(3, 1));
    }
    item.message(ITEM.standardMessage, standard);

    newItems.push({
      frame: new ProtoWriter().message(FRAME.chatItem, item).finish(),
      chatId,
      authorId,
      dateSent: BigInt(dateSent),
      dateReceived: BigInt(dateReceived),
    });
    result.added += 1;
    result.firstDate ||= dateSent;
    result.lastDate = dateSent;
  }

  // Signal restores messages in file order, so each one goes between the existing ones by time.
  // The original frames keep their own order, and a message may only follow the chat it belongs to.
  const itemByFrame = new Map(index.items.map(item => [item.frame, item]));
  const merged: Bytes[] = [];
  let next = 0;
  let chatReady = false;
  for (const frame of frames) {
    const item = itemByFrame.get(frame);
    if (item && newChatFrame && !chatReady) {
      merged.push(newChatFrame);
      chatReady = true;
    }
    if (item && chatReady) {
      while (next < newItems.length && newItems[next].dateReceived < item.dateReceived) merged.push(newItems[next++].frame);
    }
    merged.push(frame);
    const chatFrame = item ? null : getMessage(readFields(frame), FRAME.chat);
    if (chatFrame && getUint(chatFrame, 1) === chatId) chatReady = true;
  }
  if (newChatFrame && !chatReady) merged.push(newChatFrame);
  for (; next < newItems.length; next += 1) merged.push(newItems[next].frame);

  options.onProgress?.(chat.messages.length, chat.messages.length);
  result.frames = merged;
  return result;
}
