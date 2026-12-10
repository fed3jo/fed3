import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { WrongRecoveryKeyError } from '../lib/toolkit/signal-backup/container';
import { indexBackup, ITEM, type SignalContact } from '../lib/toolkit/signal-backup/frames';
import { wallClockToUtc } from '../lib/toolkit/signal-backup/merge';
import { getAllBytes, getBytes, getMessage, getString, getUint, ProtoWriter, readFields, type Bytes } from '../lib/toolkit/signal-backup/proto';
import { validateBackup } from '../lib/toolkit/signal-backup/validate';
import { openBackup, openChat, writeMergedBackup } from '../scripts/signal-merge/folder';
import { incoming, SELF_ID, STRANGER_ID, TEST_RECOVERY_KEY, writeSignalBackup } from './signal-backup-fixture';
import { buildTestZip } from './zip-fixture';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 0x80, 0, 0, 1, 0xe0, 8, 6, 0, 0, 0]);
const VOICE = new TextEncoder().encode('OggS voice note');

const CHAT = [
  '1/31/25, 9:15 AM - Messages and calls are end-to-end encrypted.',
  '1/31/25, 9:15 AM - Friend: صباح الخير',
  '1/31/25, 9:15 AM - Me: صباح النور',
  '1/31/25, 9:15 AM - Me: صباح النور',
  '1/31/25, 9:16 AM - Friend: IMG-20250131-WA0001.png (file attached)',
  'مع تعليق',
  '1/31/25, 9:17 AM - Me: PTT-20250131-WA0002.opus (file attached)',
  '1/31/25, 9:18 AM - Friend: IMG-20250131-WA0009.jpg (file attached)',
  '1/31/25, 9:19 AM - Friend: <Media omitted>',
  '1/31/25, 9:20 AM - Me: ',
  '1/31/25, 9:21 AM - Me: IMG-20250131-WA0001.png (file attached)',
].join('\n');

let folder: string;

test.beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'signal-merge-'));
  await writeFile(
    join(folder, 'chat.zip'),
    buildTestZip([
      { name: 'WhatsApp Chat with Friend.txt', content: new TextEncoder().encode(CHAT), compress: true },
      { name: 'IMG-20250131-WA0001.png', content: PNG },
      { name: 'PTT-20250131-WA0002.opus', content: VOICE },
    ]),
  );
});

test.afterEach(() => rm(folder, { recursive: true, force: true }));

const BEFORE = Date.UTC(2025, 0, 1);
const BETWEEN = Date.UTC(2025, 0, 31, 6, 16, 30);
const AFTER = Date.UTC(2025, 5, 1);

async function merge(source: string, out: string, pick = (contacts: SignalContact[]) => contacts[0]) {
  const backup = await openBackup(source, TEST_RECOVERY_KEY);
  const { chat, archive } = await openChat(join(folder, 'chat.zip'));
  const contact = pick(indexBackup(backup.contents.frames).contacts);
  return writeMergedBackup(backup, TEST_RECOVERY_KEY, out, archive, { chat, contact, selfName: 'Me', timeZone: 'Asia/Amman' });
}

function readMessages(frames: readonly Bytes[]) {
  return indexBackup(frames).items.map(item => {
    const fields = getMessage(readFields(item.frame), 4) ?? [];
    const standard = getMessage(fields, ITEM.standardMessage) ?? [];
    const attachment = getAllBytes(standard, 3).map(raw => readFields(raw))[0];
    const pointer = attachment && getMessage(attachment, 1);
    return {
      text: getString(getMessage(standard, 2) ?? [], 1),
      fromMe: getBytes(fields, ITEM.outgoing) !== null,
      sent: Number(item.dateSent),
      received: Number(item.dateReceived),
      mime: pointer ? getString(pointer, 4) : null,
      width: pointer ? Number(getUint(pointer, 8) ?? 0n) : 0,
      voice: attachment ? getUint(attachment, 2) === 1n : false,
    };
  });
}

test.describe('WhatsApp into Signal folder backup', () => {
  test('places the chat by time, keeps the original messages and stores the media', async () => {
    const original = await writeSignalBackup(folder, 'Friend', [incoming('before', BEFORE), incoming('between', BETWEEN), incoming('after', AFTER)]);
    const sourceMain = join(folder, 'SignalBackups', 'signal-backup-2026-12-10-13-16-58', 'main');
    const sourceBytes = await readFile(sourceMain);

    const report = await merge(folder, join(folder, 'out'));
    expect(report.merge).toMatchObject({ added: 8, addedMedia: 3, skippedSystem: 1, skippedEmpty: 1, omittedMedia: 1 });
    expect(report.merge.missingFiles).toEqual(['IMG-20250131-WA0009.jpg']);
    expect(report.merge.mediaNames).toHaveLength(2); // the same picture sent twice is stored once
    expect(report.warnings).toEqual([]);
    expect(await readFile(sourceMain)).toEqual(sourceBytes);

    const merged = await openBackup(join(folder, 'out'), TEST_RECOVERY_KEY);
    expect(merged.contents.info).toEqual(original.info);
    const messages = readMessages(merged.contents.frames);
    expect(messages.map(m => m.text)).toEqual([
      'before',
      'صباح الخير',
      'صباح النور',
      'صباح النور',
      'مع تعليق',
      'between',
      '',
      'IMG-20250131-WA0009.jpg',
      '<Media omitted>',
      '',
      'after',
      '',
    ]);
    expect(messages[1].sent).toBe(Date.UTC(2025, 0, 31, 6, 15)); // 9:15 in Amman
    expect(new Set(messages.map(m => m.sent)).size).toBe(messages.length);
    expect(messages.every((m, i) => i === 0 || m.received >= messages[i - 1].received)).toBe(true);
    expect(messages[2].fromMe).toBe(true);
    expect(messages[4]).toMatchObject({ fromMe: false, mime: 'image/png', width: 640 });
    expect(messages[6]).toMatchObject({ fromMe: true, mime: 'audio/ogg', voice: true });
  });

  test('running it again adds nothing', async () => {
    await writeSignalBackup(folder, 'Friend', []);
    await merge(folder, join(folder, 'once'));
    const again = await merge(join(folder, 'once'), join(folder, 'twice'));
    expect(again.merge).toMatchObject({ added: 0, skippedDuplicates: 8, mediaNames: [] });
  });

  test('creates the chat when the contact has none yet', async () => {
    await writeSignalBackup(folder, 'Friend', [incoming('before', BEFORE)]);
    await merge(folder, join(folder, 'out'), contacts => contacts.find(c => c.recipientId === BigInt(STRANGER_ID)) ?? contacts[0]);
    const merged = await openBackup(join(folder, 'out'), TEST_RECOVERY_KEY);
    const index = indexBackup(merged.contents.frames);
    const chat = index.chats.find(c => c.recipientId === BigInt(STRANGER_ID));
    expect(index.items.filter(item => item.chatId === chat?.chatId)).toHaveLength(8);
  });

  test('writes nothing with a wrong key and never overwrites a folder', async () => {
    await writeSignalBackup(folder, 'Friend', []);
    await expect(openBackup(folder, 'a'.repeat(64))).rejects.toBeInstanceOf(WrongRecoveryKeyError);
    await merge(folder, join(folder, 'out'));
    await expect(merge(folder, join(folder, 'out'))).rejects.toThrow(/already exists/);
    expect(existsSync(join(folder, 'out', 'SignalBackups-unfinished'))).toBe(false);
    expect(await readdir(join(folder, 'out', 'SignalBackups', 'files'))).toHaveLength(256);
  });

  test('merges an iPhone export into an iPhone backup that has no media yet', async () => {
    await writeSignalBackup(folder, 'Friend', [incoming('before', BEFORE)], '8.40.0.2057', false);
    const photo = '00000003-PHOTO-2025-01-31-09-16-05.png';
    const voice = '00000004-AUDIO-2025-01-31-09-17-10.opus';
    await writeFile(
      join(folder, 'chat.zip'),
      buildTestZip([
        {
          name: '_chat.txt',
          content: new TextEncoder().encode(
            [
              '[31/01/2025, 9:15:20 AM] Friend: \u200eMessages and calls are end-to-end encrypted.',
              '[31/01/2025, 9:15:40 AM] Me: صباح الخير',
              `\u200e[31/01/2025, 9:16:05 AM] Friend: \u200e<attached: ${photo}>`,
              `\u200e[31/01/2025, 9:17:10 AM] Me: \u200e<attached: ${voice}>`,
            ].join('\r\n'),
          ),
          compress: true,
        },
        { name: photo, content: PNG },
        { name: voice, content: VOICE },
      ]),
    );

    const report = await merge(folder, join(folder, 'out'));
    expect(report.merge).toMatchObject({ addedMedia: 2, missingFiles: [] });
    expect(report.checkedMedia).toBe(2);
    expect(report.warnings).toEqual([]);

    const merged = await openBackup(join(folder, 'out'), TEST_RECOVERY_KEY);
    expect(merged.mediaNames).toEqual(report.merge.mediaNames);
    const messages = readMessages(merged.contents.frames);
    expect(messages.find(m => m.text === 'صباح الخير')).toMatchObject({ fromMe: true, sent: Date.UTC(2025, 0, 31, 6, 15, 40) });
    expect(messages.find(m => m.mime === 'image/png')).toMatchObject({ fromMe: false, width: 640 });
    expect(messages.find(m => m.voice)).toMatchObject({ fromMe: true, mime: 'audio/ogg' });
  });

  test('leaves behind the hidden files a Mac or iPhone adds to the media folders', async () => {
    await writeSignalBackup(folder, 'Friend', []);
    const files = join(folder, 'SignalBackups', 'files');
    const [group] = await readdir(files);
    await writeFile(join(files, '.DS_Store'), 'x');
    await writeFile(join(files, group, '.DS_Store'), 'x');
    const report = await merge(folder, join(folder, 'out'));
    expect(report.warnings).toEqual([]);
    expect(await readdir(join(folder, 'out', 'SignalBackups', 'files', group))).not.toContain('.DS_Store');
  });

  test('refuses a backup made by Signal Desktop, which lacks the full phone history', async () => {
    await writeSignalBackup(folder, 'Friend', [incoming('before', BEFORE)], 'Desktop 8.1.0');
    await expect(openBackup(folder, TEST_RECOVERY_KEY)).rejects.toThrow(/made by Signal on a computer/);
  });

  test('the checker catches messages Signal would refuse', async () => {
    const { frames, info } = await writeSignalBackup(folder, 'Friend', []);
    expect(validateBackup(info, frames).errors).toEqual([]);
    const item = (build: (writer: ProtoWriter) => ProtoWriter) =>
      new ProtoWriter().message(4, build(new ProtoWriter().uint(1, 1).uint(2, SELF_ID).uint(3, 5))).finish();
    const problems = [
      item(w => w),
      item(w => w.message(8, new ProtoWriter().uint(1, 5)).message(11, new ProtoWriter().message(2, new ProtoWriter().string(1, 'x')))),
      item(w => w.message(9, new ProtoWriter()).message(11, new ProtoWriter())),
      item(w => w.message(9, new ProtoWriter().message(1, new ProtoWriter().uint(1, 99)))),
      frames[1],
      frames[0],
    ];
    for (const bad of problems) expect(validateBackup(info, [...frames, bad]).errors).not.toEqual([]);
  });

  test('turns the phone clock into real time across daylight saving', () => {
    // Jordan was UTC+2 in January 2022 and has stayed on UTC+3 since October 2022
    expect(wallClockToUtc(Date.UTC(2022, 0, 10, 12), 'Asia/Amman')).toBe(Date.UTC(2022, 0, 10, 10));
    expect(wallClockToUtc(Date.UTC(2026, 0, 10, 12), 'Asia/Amman')).toBe(Date.UTC(2026, 0, 10, 9));
    expect(wallClockToUtc(Date.UTC(2026, 0, 10, 12), 'UTC')).toBe(Date.UTC(2026, 0, 10, 12));
  });
});
