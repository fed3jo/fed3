/** Reads a "SignalBackups" folder and writes a merged copy next to it. The original is never opened for writing. */

import { constants, existsSync, openAsBlob } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import {
  localMediaName,
  openMain,
  openMedia,
  readFilesList,
  readMetadata,
  sealMain,
  sha256,
  writeFilesList,
  writeMetadata,
  type BackupContents,
} from '../../lib/toolkit/signal-backup/container';
import { mergeWhatsAppChat, type MergeOptions, type MergeResult } from '../../lib/toolkit/signal-backup/merge';
import { getString, readFields, type Bytes } from '../../lib/toolkit/signal-backup/proto';
import { validateBackup } from '../../lib/toolkit/signal-backup/validate';
import { parseWhatsAppChat, type WhatsAppChat } from '../../lib/toolkit/whatsapp-parser';
import { readZipArchive, type ZipArchive } from '../../lib/toolkit/zip-reader';

// The Mac and iPhone file apps leave their own hidden files between the media
const MEDIA_NAME = /^[0-9a-f]{64}$/;
const SNAPSHOT = /^signal-backup-\d{4}(?:-\d{2}){5}$/;

export type OpenBackup = {
  root: string;
  snapshot: string;
  contents: BackupContents;
  mediaNames: string[];
  backupKey: Bytes;
  backupId: Bytes;
};

async function readBytes(path: string): Promise<Bytes> {
  return new Uint8Array(await readFile(path));
}

/** Accepts the SignalBackups folder itself or the folder that holds it, and picks the newest snapshot. */
export async function findSnapshot(path: string): Promise<{ root: string; snapshot: string }> {
  const given = resolve(path);
  const nested = join(given, 'SignalBackups');
  const root = existsSync(nested) ? nested : given;
  const snapshots = (await readdir(root)).filter(name => SNAPSHOT.test(name)).sort();
  const snapshot = snapshots.at(-1);
  if (!snapshot || !existsSync(join(root, 'files'))) throw new Error(`No Signal backup found in ${given}`);
  return { root, snapshot };
}

export async function openBackup(path: string, recoveryKey: string): Promise<OpenBackup> {
  const { root, snapshot } = await findSnapshot(path);
  const read = (name: string) => readBytes(join(root, snapshot, name));
  const { backupKey, backupId, messageKeys } = await readMetadata(await read('metadata'), recoveryKey);
  const contents = await openMain(await read('main'), messageKeys);
  // Signal Desktop writes the same format but only knows the history since it was linked to the phone
  if (getString(readFields(contents.info), 4)?.startsWith('Desktop')) {
    throw new Error('This backup was made by Signal on a computer, and restoring it can lose messages that are only on the phone. Use the SignalBackups folder from the phone');
  }
  // Signal for iPhone leaves this list out when the backup has no media at all
  const mediaNames = existsSync(join(root, snapshot, 'files')) ? readFilesList(await read('files')) : [];
  return { root, snapshot, contents, mediaNames, backupKey, backupId };
}

export async function openChat(zipPath: string): Promise<{ chat: WhatsAppChat; archive: ZipArchive }> {
  const archive = await readZipArchive(await openAsBlob(zipPath));
  const texts = archive.entries.filter(entry => !entry.isDirectory && /\.txt$/i.test(entry.name));
  const main = texts.find(entry => /(?:^|\/)(?:_chat|WhatsApp Chat.*|.*واتساب.*)\.txt$/i.test(entry.name)) ?? texts[0];
  if (!main) throw new Error('This ZIP has no WhatsApp chat in it');
  const title = /_chat\.txt$/i.test(main.name) ? basename(zipPath) : basename(main.name);
  const chat = parseWhatsAppChat(await archive.extractText(main), title, archive.entries.map(entry => entry.name));
  return { chat, archive };
}

function mediaPath(root: string, name: string): string {
  return join(root, 'files', name.slice(0, 2), name);
}

function snapshotName(date: Date): string {
  return `signal-backup-${date.toISOString().slice(0, 19).replace(/[T:]/g, '-')}`;
}

async function listMedia(root: string): Promise<string[]> {
  const folders = await readdir(join(root, 'files'), { withFileTypes: true });
  const lists = await Promise.all(
    folders.filter(folder => folder.isDirectory()).map(folder => readdir(join(root, 'files', folder.name))),
  );
  return lists.flat().filter(name => MEDIA_NAME.test(name));
}

export type WriteReport = { target: string; snapshot: string; merge: MergeResult; checkedMedia: number; warnings: string[] };

/**
 * Writes the merged backup to `outputFolder/SignalBackups`, then opens it again from disk and checks it.
 * The folder only gets its final name once every check has passed.
 */
export async function writeMergedBackup(
  backup: OpenBackup,
  recoveryKey: string,
  outputFolder: string,
  archive: ZipArchive,
  options: Omit<MergeOptions, 'hasMedia' | 'loadMedia' | 'storeMedia'>,
): Promise<WriteReport> {
  const target = join(resolve(outputFolder), 'SignalBackups');
  const work = `${target}-unfinished`;
  for (const path of [target, work]) {
    if (existsSync(path)) throw new Error(`${path} already exists. Move it away or choose another output folder`);
  }

  for (let i = 0; i < 256; i += 1) {
    await mkdir(join(work, 'files', i.toString(16).padStart(2, '0')), { recursive: true });
  }
  await writeFile(join(work, '.nomedia'), '');
  for (const name of await listMedia(backup.root)) {
    await copyFile(mediaPath(backup.root, name), mediaPath(work, name), constants.COPYFILE_EXCL);
  }

  const merge = await mergeWhatsAppChat(backup.contents.frames, {
    ...options,
    hasMedia: name => archive.findEntry(name) !== undefined,
    loadMedia: async name => {
      const entry = archive.findEntry(name);
      if (!entry) throw new Error(`${name} is not in the ZIP`);
      const data = new Uint8Array(await archive.extractBytes(entry));
      if (data.length !== entry.uncompressedSize) throw new Error(`${name} is damaged in the ZIP`);
      return data;
    },
    storeMedia: (name, sealed) => writeFile(mediaPath(work, name), sealed, { flag: 'wx' }),
  });

  const metadata = await writeMetadata(backup.backupKey, backup.backupId);
  const { messageKeys } = await readMetadata(metadata, recoveryKey);
  const snapshot = snapshotName(new Date());
  const folder = join(work, snapshot);
  await mkdir(folder);
  await writeFile(join(folder, 'metadata'), metadata);
  await writeFile(join(folder, 'main'), await sealMain({ info: backup.contents.info, frames: merge.frames }, messageKeys));
  await writeFile(join(folder, 'files'), writeFilesList([...backup.mediaNames, ...merge.mediaNames]));

  const { checkedMedia, warnings } = await verifyMergedBackup(backup, work, recoveryKey, merge);
  await rename(work, target);
  return { target, snapshot, merge, checkedMedia, warnings };
}

async function verifyMergedBackup(
  original: OpenBackup,
  path: string,
  recoveryKey: string,
  merge: MergeResult,
): Promise<{ checkedMedia: number; warnings: string[] }> {
  const merged = await openBackup(path, recoveryKey);

  // Every original frame must still be there, byte for byte and in the same order
  const added = merged.contents.frames.length - original.contents.frames.length;
  let matched = 0;
  for (const frame of merged.contents.frames) {
    const expected = original.contents.frames[matched];
    if (expected && Buffer.compare(frame, expected) === 0) matched += 1;
  }
  if (matched !== original.contents.frames.length) throw new Error('Check failed: an original message was lost or moved');
  if (added < merge.added || added > merge.added + 1) throw new Error('Check failed: wrong number of new messages');

  const before = validateBackup(original.contents.info, original.contents.frames);
  const after = validateBackup(merged.contents.info, merged.contents.frames);
  if (after.errors.length > before.errors.length) throw new Error(`Check failed: ${after.errors.slice(0, 5).join('; ')}`);

  const listed = new Set(merged.mediaNames);
  const fresh = new Set(merge.mediaNames);
  const warnings = before.errors.map(error => `Already in the original backup: ${error}`);
  const checked = new Set<string>();
  for (const reference of after.media) {
    const name = await localMediaName(reference.plaintextHash, reference.localKey);
    if (checked.has(name)) continue;
    checked.add(name);
    const file = mediaPath(path, name);
    const present = listed.has(name) && existsSync(file) && (await stat(file)).isFile();
    const plaintext = present ? await openMedia(await readBytes(file), reference.localKey, reference.size) : null;
    const intact = plaintext !== null && Buffer.compare(await sha256(plaintext), reference.plaintextHash) === 0;
    if (intact) continue;
    if (fresh.has(name)) throw new Error(`Check failed: new media file ${name} cannot be read back`);
    checked.delete(name);
    warnings.push(`Media file ${name} was already missing or damaged in the original backup`);
  }
  for (const name of fresh) if (!checked.has(name)) throw new Error(`Check failed: no message points to ${name}`);
  return { checkedMedia: checked.size, warnings };
}
