import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  deriveBackupId,
  deriveBackupKey,
  deriveMessageKeys,
  localMediaName,
  randomBytes,
  sealMain,
  sealMedia,
  sha256,
  writeFilesList,
  writeMetadata,
} from '../lib/toolkit/signal-backup/container';
import { ProtoWriter, type Bytes } from '../lib/toolkit/signal-backup/proto';

export const TEST_RECOVERY_KEY = 'dtjs858asj6tv0jzsqrsmj0ubp335pisj98e9ssnss8myoc08drhtcktyawvx45l';
export const SELF_ID = 1;
export const FRIEND_ID = 2;
export const STRANGER_ID = 3;
export const FRIEND_CHAT_ID = 1;

const frame = (no: number, message: ProtoWriter) => new ProtoWriter().message(no, message).finish();

export function incoming(text: string, at: number, received = at): Bytes {
  const details = new ProtoWriter().uint(1, received).uint(2, at).uint(3, 1);
  const body = new ProtoWriter().message(2, new ProtoWriter().string(1, text));
  return frame(4, new ProtoWriter().uint(1, FRIEND_CHAT_ID).uint(2, FRIEND_ID).uint(3, at).message(8, details).message(11, body));
}

/**
 * A small but complete backup in Signal's folder format, laid out in the order Signal Android exports.
 * Without the photo it is what Signal for iPhone writes when there is no media: empty `files` folder, no media list.
 */
export async function writeSignalBackup(folder: string, friendName: string, messages: Bytes[], appVersion = 'test', withPhoto = true): Promise<{ frames: Bytes[]; info: Bytes }> {
  const root = join(folder, 'SignalBackups');
  const snapshot = join(root, 'signal-backup-2026-12-10-13-16-58');
  await mkdir(snapshot, { recursive: true });

  const photo = randomBytes(3_000);
  const localKey = randomBytes(64);
  const hash = await sha256(photo);
  const mediaName = await localMediaName(hash, localKey);
  await mkdir(withPhoto ? join(root, 'files', mediaName.slice(0, 2)) : join(root, 'files'), { recursive: true });
  if (withPhoto) await writeFile(join(root, 'files', mediaName.slice(0, 2), mediaName), await sealMedia(photo, localKey));

  const locator = new ProtoWriter().bytes(1, randomBytes(64)).uint(3, photo.length).bytes(9, localKey).bytes(10, hash);
  const pointer = new ProtoWriter().string(4, 'image/jpeg').message(13, locator);
  const status = new ProtoWriter().uint(1, FRIEND_ID).uint(2, 1_765_000_000_000).message(6, new ProtoWriter());
  const photoMessage = new ProtoWriter()
    .uint(1, FRIEND_CHAT_ID)
    .uint(2, SELF_ID)
    .uint(3, 1_765_000_000_000)
    .message(9, new ProtoWriter().message(1, status).uint(2, 1_765_000_000_000))
    .message(11, new ProtoWriter().message(3, new ProtoWriter().message(1, pointer).uint(3, 1)));

  const contact = (aci: number, name: string, number: number) =>
    new ProtoWriter().bytes(1, new Uint8Array(16).fill(aci)).uint(4, number).message(7, new ProtoWriter()).string(11, name);
  const info = new ProtoWriter().uint(1, 1).uint(2, 1_765_372_618_000).bytes(3, randomBytes(32)).string(4, appVersion).finish();
  const frames = [
    frame(1, new ProtoWriter().bytes(1, randomBytes(32))),
    frame(2, new ProtoWriter().uint(1, SELF_ID).message(5, new ProtoWriter())),
    frame(2, new ProtoWriter().uint(1, FRIEND_ID).message(2, contact(0x22, friendName, 962790000001))),
    frame(2, new ProtoWriter().uint(1, STRANGER_ID).message(2, contact(0x33, 'Someone Else', 962790000002))),
    frame(3, new ProtoWriter().uint(1, FRIEND_CHAT_ID).uint(2, FRIEND_ID).uint(10, 1)),
    ...messages,
    ...(withPhoto ? [frame(4, photoMessage)] : []),
  ];

  const backupKey = await deriveBackupKey(TEST_RECOVERY_KEY);
  const backupId = await deriveBackupId(backupKey, new Uint8Array(16).fill(0x11));
  await writeFile(join(snapshot, 'metadata'), await writeMetadata(backupKey, backupId));
  await writeFile(join(snapshot, 'main'), await sealMain({ info, frames }, await deriveMessageKeys(backupKey, backupId)));
  if (withPhoto) await writeFile(join(snapshot, 'files'), writeFilesList([mediaName]));
  return { frames, info };
}
