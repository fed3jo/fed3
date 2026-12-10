/** Reads the parts of a Signal backup that a merge needs: people, chats and message order. */

import { getAllBytes, getBytes, getMessage, getString, getUint, readFields, type Bytes, type ProtoField } from './proto';

// Field numbers from Signal's Backup.proto
export const FRAME = { account: 1, recipient: 2, chat: 3, chatItem: 4 } as const;
const RECIPIENT = { id: 1, contact: 2, self: 5 } as const;
export const ITEM = {
  chatId: 1,
  authorId: 2,
  dateSent: 3,
  incoming: 8,
  outgoing: 9,
  directionless: 10,
  standardMessage: 11,
} as const;

export type SignalContact = {
  recipientId: bigint;
  names: string[];
  e164: string | null;
  hasAci: boolean;
};

export type SignalChat = { chatId: bigint; recipientId: bigint };

export type SignalItem = {
  frame: Bytes;
  chatId: bigint;
  authorId: bigint;
  dateSent: bigint;
  dateReceived: bigint;
};

export type SignalBackupIndex = {
  selfId: bigint;
  contacts: SignalContact[];
  chats: SignalChat[];
  items: SignalItem[];
};

export class SignalBackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SignalBackupFormatError';
  }
}

function fullName(fields: readonly ProtoField[] | null, givenNo: number, familyNo: number): string {
  return fields ? `${getString(fields, givenNo)} ${getString(fields, familyNo)}`.trim() : '';
}

function readContact(recipientId: bigint, contact: ProtoField[]): SignalContact {
  const e164 = getUint(contact, 4);
  const names = [
    fullName(getMessage(contact, 16), 1, 2), // nickname the user chose
    getString(contact, 20), // phone address book nickname
    fullName(contact, 18, 19), // phone address book name
    fullName(contact, 11, 12), // profile name
    getString(contact, 3), // username
  ];
  return {
    recipientId,
    names: [...new Set(names.filter(Boolean))],
    e164: e164 ? `+${e164}` : null,
    hasAci: getBytes(contact, 1)?.length === 16,
  };
}

export function readItem(frame: Bytes, item: readonly ProtoField[]): SignalItem {
  const dateSent = getUint(item, ITEM.dateSent) ?? 0n;
  const incoming = getMessage(item, ITEM.incoming);
  const outgoing = getMessage(item, ITEM.outgoing);
  // The same fallback Signal uses when it restores: no receive time means "when it was sent"
  const received = (incoming && getUint(incoming, 1)) || (outgoing && getUint(outgoing, 2)) || dateSent;
  return {
    frame,
    chatId: getUint(item, ITEM.chatId) ?? 0n,
    authorId: getUint(item, ITEM.authorId) ?? 0n,
    dateSent,
    dateReceived: received,
  };
}

export function indexBackup(frames: readonly Bytes[]): SignalBackupIndex {
  let selfId: bigint | null = null;
  const contacts: SignalContact[] = [];
  const chats: SignalChat[] = [];
  const items: SignalItem[] = [];

  for (const frame of frames) {
    const fields = readFields(frame);
    const item = getMessage(fields, FRAME.chatItem);
    if (item) {
      items.push(readItem(frame, item));
      continue;
    }

    const recipient = getMessage(fields, FRAME.recipient);
    if (recipient) {
      const id = getUint(recipient, RECIPIENT.id) ?? 0n;
      const contact = getMessage(recipient, RECIPIENT.contact);
      if (contact) contacts.push(readContact(id, contact));
      if (getBytes(recipient, RECIPIENT.self)) selfId = id;
    }
    const chat = getMessage(fields, FRAME.chat);
    if (chat) chats.push({ chatId: getUint(chat, 1) ?? 0n, recipientId: getUint(chat, 2) ?? 0n });
  }

  if (selfId === null) throw new SignalBackupFormatError('The backup has no account owner');
  return { selfId, contacts, chats, items };
}

/** What makes two messages the same one, so running a merge twice does not duplicate the chat. */
export function itemSignature(frame: Bytes): string {
  const item = getMessage(readFields(frame), FRAME.chatItem) ?? [];
  const message = getMessage(item, ITEM.standardMessage) ?? [];
  const text = getMessage(message, 2);
  const fileNames = getAllBytes(message, 3).map(attachment => {
    const pointer = getMessage(readFields(attachment), 1);
    return pointer ? getString(pointer, 7) : '';
  });
  return JSON.stringify([String(getUint(item, ITEM.authorId) ?? 0n), text ? getString(text, 1) : '', fileNames]);
}
