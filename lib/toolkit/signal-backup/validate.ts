/**
 * Checks a backup against the rules libsignal enforces before Signal accepts one
 * (rust/message-backup: backup.rs, chat.rs, file.rs, standard_message.rs). It covers the structure and
 * ordinary messages; frames of other kinds are only checked for valid references.
 */

import { FRAME, ITEM } from './frames';
import { getAllBytes, getBytes, getMessage, getUint, readFields, type Bytes, type ProtoField } from './proto';

const MAX_TIMESTAMP = 8_640_000_000_000_000n;
const MAX_BODY_BYTES = 128 * 1024;

export type MediaReference = { plaintextHash: Bytes; localKey: Bytes; size: number };
export type ValidationReport = { errors: string[]; media: MediaReference[] };

type RecipientKind = 'self' | 'contact' | 'contact-without-account' | 'other';

function checkLocator(locator: ProtoField[] | null, media: MediaReference[]): string | null {
  if (!locator) return 'attachment without locator info';
  if (locator.length === 0) return null; // Signal's way to say "this file is gone"
  const key = getBytes(locator, 1);
  const hash = getBytes(locator, 10);
  const digest = getBytes(locator, 11);
  const transitKey = getBytes(locator, 4);
  const localKey = getBytes(locator, 9);
  if ((transitKey === null) !== (getUint(locator, 5) === null)) return 'attachment with half of its server location';
  if (!hash?.length && !digest?.length) return 'attachment without integrity check';
  if (!key?.length) return 'attachment without key';
  if (digest && !transitKey) return 'attachment digest without server location';
  if (!hash && localKey) return 'attachment with a local key but no plaintext hash';
  if (hash && localKey) {
    if (hash.length !== 32 || localKey.length !== 64) return 'attachment with a hash or local key of the wrong length';
    media.push({ plaintextHash: hash, localKey, size: Number(getUint(locator, 3) ?? 0n) });
  }
  return null;
}

function checkStandardMessage(message: ProtoField[], media: MediaReference[]): string | null {
  const text = getMessage(message, 2);
  const attachments = getAllBytes(message, 3);
  if (!text && attachments.length === 0) return 'message with neither text nor attachment';
  if (text) {
    const length = getBytes(text, 1)?.length ?? 0;
    if (length === 0 && attachments.length === 0) return 'message with empty text';
    if (length > MAX_BODY_BYTES) return 'message text is too long';
  }
  for (const attachment of attachments) {
    const pointer = getMessage(readFields(attachment), 1);
    if (!pointer) return 'attachment without file pointer';
    const problem = checkLocator(getMessage(pointer, 13), media);
    if (problem) return problem;
  }
  return null;
}

export function validateBackup(info: Bytes, frames: readonly Bytes[]): ValidationReport {
  const errors: string[] = [];
  const media: MediaReference[] = [];
  const recipients = new Map<bigint, RecipientKind>();
  const chats = new Map<bigint, bigint>();
  let accounts = 0;

  if (getBytes(readFields(info), 3)?.length !== 32) errors.push('header: media root key must be 32 bytes');

  for (const [position, frame] of frames.entries()) {
    const fail = (problem: string) => errors.push(`frame ${position}: ${problem}`);
    const fields = readFields(frame);

    if (getBytes(fields, FRAME.account)) {
      accounts += 1;
      if (position !== 0) fail('account data is not the first frame');
    }

    const recipient = getMessage(fields, FRAME.recipient);
    if (recipient) {
      const id = getUint(recipient, 1) ?? 0n;
      const contact = getMessage(recipient, 2);
      if (id === 0n) fail('recipient with ID 0');
      if (recipients.has(id)) fail(`recipient ${id} appears twice`);
      let kind: RecipientKind = 'other';
      if (getBytes(recipient, 5)) kind = 'self';
      else if (contact) kind = getBytes(contact, 1) || getUint(contact, 4) ? 'contact' : 'contact-without-account';
      recipients.set(id, kind);
    }

    const chat = getMessage(fields, FRAME.chat);
    if (chat) {
      const id = getUint(chat, 1) ?? 0n;
      const recipientId = getUint(chat, 2) ?? 0n;
      if (id === 0n) fail('chat with ID 0');
      if (chats.has(id)) fail(`chat ${id} appears twice`);
      if (!recipients.has(recipientId)) fail(`chat ${id} points to a missing recipient`);
      chats.set(id, recipientId);
    }

    const item = getMessage(fields, FRAME.chatItem);
    if (!item) continue;
    const chatRecipient = chats.get(getUint(item, ITEM.chatId) ?? 0n);
    const authorId = getUint(item, ITEM.authorId) ?? 0n;
    const author = recipients.get(authorId);
    const incoming = getMessage(item, ITEM.incoming);
    const outgoing = getMessage(item, ITEM.outgoing);
    const directions = [ITEM.incoming, ITEM.outgoing, ITEM.directionless].filter(no => getBytes(item, no));
    const timestamps = [getUint(item, ITEM.dateSent), incoming && getUint(incoming, 1), outgoing && getUint(outgoing, 2)];

    if (chatRecipient === undefined) fail('message in a missing chat');
    if (author === undefined) fail('message from a missing recipient');
    if (directions.length !== 1) fail('message without exactly one direction');
    if (timestamps.some(time => time && time > MAX_TIMESTAMP)) fail('message date is out of range');
    if (incoming && author === 'self') fail('incoming message from the account owner');
    if (incoming && author === 'contact-without-account') fail('incoming message from a contact with no account or number');
    if (incoming && author === 'contact' && chatRecipient !== undefined) {
      const peer = recipients.get(chatRecipient);
      if (peer === 'self' || (peer?.startsWith('contact') && chatRecipient !== authorId)) fail('message in the wrong chat');
    }
    if (outgoing) {
      if (author !== 'self') fail('outgoing message from someone else');
      for (const raw of getAllBytes(outgoing, 1)) {
        const target = recipients.get(getUint(readFields(raw), 1) ?? 0n);
        if (target === undefined || target === 'other') fail('send status for an unknown recipient');
      }
    }
    const standard = getMessage(item, ITEM.standardMessage);
    const problem = standard && checkStandardMessage(standard, media);
    if (problem) fail(problem);
  }

  if (accounts !== 1) errors.push(`expected one account frame, found ${accounts}`);
  const owners = [...recipients.values()].filter(kind => kind === 'self').length;
  if (owners !== 1) errors.push(`expected one account owner, found ${owners}`);
  return { errors, media };
}
