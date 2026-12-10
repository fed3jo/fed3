import { mimeFromName } from './media-types';
import type { WhatsAppChat, WhatsAppMessage } from './whatsapp-parser';

export type SignalJsonMessage = {
  id: number;
  type: 'message' | 'service';
  date: string;
  date_unixtime: string;
  from?: string;
  from_id?: string;
  text: string | Array<string | { type: string; text: string }>;
  photo?: string;
  file?: string;
  media_type?: 'voice_message' | 'video_file';
  mime_type?: string;
  action?: string;
};

export type SignalTelegramJsonExport = {
  name: string;
  type: 'personal_chat' | 'private_group';
  id: number;
  messages: SignalJsonMessage[];
};

export type SignalImportOptions = {
  selfName?: string;
  chatType?: 'personal_chat' | 'private_group';
};

function stableSenderId(sender: string, selfName?: string): string {
  if (selfName && sender === selfName) {
    return 'user1000001';
  }
  let hash = 2166136261;
  for (let i = 0; i < sender.length; i += 1) {
    hash ^= sender.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `user${2000000 + (Math.abs(hash) % 8000000)}`;
}

function mapMessage(msg: WhatsAppMessage, options: SignalImportOptions): SignalJsonMessage {
  if (msg.isSystem || !msg.sender) {
    return {
      id: msg.id,
      type: 'service',
      date: msg.timestampIso,
      date_unixtime: String(msg.unixSeconds),
      action: 'custom_service',
      text: msg.text,
    };
  }

  const out: SignalJsonMessage = {
    id: msg.id,
    type: 'message',
    date: msg.timestampIso,
    date_unixtime: String(msg.unixSeconds),
    from: msg.sender,
    from_id: stableSenderId(msg.sender, options.selfName),
    text: msg.mediaOmitted && !msg.text ? '<Media omitted>' : msg.text,
  };

  if (msg.attachmentName) {
    const mediaPath = msg.attachmentName;
    const mimeType = msg.attachmentMime ?? mimeFromName(mediaPath);
    if (msg.attachmentKind === 'image') {
      out.photo = mediaPath;
    } else if (msg.attachmentKind === 'audio') {
      out.file = mediaPath;
      out.media_type = 'voice_message';
      out.mime_type = mimeType;
    } else if (msg.attachmentKind === 'video') {
      out.file = mediaPath;
      out.media_type = 'video_file';
      out.mime_type = mimeType;
    } else {
      out.file = mediaPath;
      out.mime_type = mimeType;
    }
  }

  return out;
}

export function buildSignalImportJson(
  chat: WhatsAppChat,
  options: SignalImportOptions = {},
): SignalTelegramJsonExport {
  const isGroup =
    options.chatType === 'private_group' ||
    (!options.chatType && chat.participants.length > 2);

  return {
    name: chat.title,
    type: isGroup ? 'private_group' : 'personal_chat',
    id: 9100001,
    messages: chat.messages.map(m => mapMessage(m, options)),
  };
}

/**
 * `signalbackup-tools INPUT PASSPHRASE --importjson FILE -o OUTPUT`, from the tool's README.
 * Contacts must already exist in the backup, so the name in the JSON is mapped to its recipient id
 * (listed by --listrecipients) by hand.
 */
export function buildSignalBackupCliCommand(
  backupFile = 'signal.backup',
  jsonFile = 'result.json',
  contactName?: string,
): string {
  const map = ` --mapjsoncontacts "${(contactName ?? 'NAME').replace(/"/g, '')}=<RECIPIENT_ID>"`;
  return `signalbackup-tools "${backupFile}" <BACKUP_PASSPHRASE> --importjson "${jsonFile}"${map} -o "merged.backup"`;
}
