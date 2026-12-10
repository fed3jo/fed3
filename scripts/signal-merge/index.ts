/**
 * Adds a WhatsApp chat export to a Signal on-device backup.
 *
 *   npx -y tsx@4 scripts/signal-merge/index.ts
 *
 * It asks for everything it needs. The answers can also be given up front:
 *   --backup <SignalBackups folder>  --chat <WhatsApp ZIP>  --out <new folder>  --contact <name or +number>
 *   --me <your name in WhatsApp>  --tz <Asia/Amman>  --yes
 * The recovery key is asked for on screen and never leaves this process.
 */

import { existsSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { parseArgs } from 'node:util';
import { normalizeRecoveryKey, WrongRecoveryKeyError } from '../../lib/toolkit/signal-backup/container';
import { indexBackup, type SignalContact } from '../../lib/toolkit/signal-backup/frames';
import { findSnapshot, openBackup, openChat, writeMergedBackup, type OpenBackup } from './folder';

let muted = false;
const screen = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) process.stdout.write(chunk);
    done();
  },
});
const terminal = createInterface({ input: process.stdin, output: screen, terminal: process.stdin.isTTY });
const pending: string[] = [];
const waiting: Array<(line: string) => void> = [];
terminal.on('line', line => {
  const resolve = waiting.shift();
  if (resolve) resolve(line);
  else pending.push(line);
});

// Input ended early: answer with nothing, so every question fails loudly instead of waiting forever
let inputEnded = false;
terminal.on('close', () => {
  inputEnded = true;
  waiting.splice(0).forEach(resolve => resolve(''));
});

function ask(question: string, hidden = false): Promise<string> {
  process.stdout.write(question);
  const early = pending.shift();
  if (early !== undefined) return Promise.resolve(early);
  if (inputEnded) return Promise.resolve('');
  muted = hidden;
  return new Promise(resolve => {
    waiting.push(line => {
      if (hidden) process.stdout.write('\n');
      muted = false;
      resolve(line);
    });
  });
}

/** Dragging a file onto a terminal adds quotes on Windows and backslashes before spaces elsewhere. */
function cleanPath(input: string): string {
  const path = input.trim().replace(/^(['"])(.*)\1$/, '$2');
  return process.platform === 'win32' ? path : path.replace(/\\(.)/g, '$1');
}

async function askPath<T>(question: string, given: string | undefined, open: (path: string) => Promise<T>): Promise<T & { path: string }> {
  if (given) return { ...(await open(given)), path: given };
  for (;;) {
    const path = cleanPath(await ask(question));
    if (!path) throw new Error('Stopped, nothing was written');
    try {
      return { ...(await open(path)), path };
    } catch (error) {
      console.log(`  ${error instanceof Error ? error.message : error}. Try again, or press Enter to stop.`);
    }
  }
}

/** The key may arrive in several lines when it is copied in groups, so pieces are collected until it is whole. */
async function askKeyAndOpen(backupPath: string): Promise<{ recoveryKey: string; backup: OpenBackup }> {
  let typed = '';
  let question = '\nSignal recovery key (64 characters, nothing shows while you paste), then Enter: ';
  for (;;) {
    const line = await ask(question, true);
    if (!line.trim() && !typed) throw new Error('No recovery key was entered. Nothing was written');
    typed = line.trim() ? typed + line.replace(/[\s-]/g, '') : '';
    question = 'Recovery key: ';
    if (typed.length > 0 && typed.length < 64) {
      console.log(`  ${typed.length} of 64 characters so far. Paste the rest, or press Enter to start over.`);
      continue;
    }
    const recoveryKey = normalizeRecoveryKey(typed);
    const length = typed.length;
    typed = '';
    if (!recoveryKey) {
      console.log(length ? `  That was ${length} characters and is not a recovery key. It has exactly 64 letters and digits.` : '  Starting over.');
      continue;
    }
    try {
      return { recoveryKey, backup: await openBackup(backupPath, recoveryKey) };
    } catch (error) {
      if (!(error instanceof WrongRecoveryKeyError)) throw error;
      console.log('  This key does not open this backup. Check it in Signal under "View recovery key" and try again.');
    }
  }
}

const simplify = (name: string) => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function describe(contact: SignalContact): string {
  return [contact.names.join(' / ') || 'no name', contact.e164].filter(Boolean).join('  ');
}

async function chooseContact(contacts: SignalContact[], wanted: string): Promise<SignalContact> {
  const usable = contacts.filter(contact => contact.hasAci || contact.e164);
  const matches = usable.filter(
    contact => contact.names.some(name => simplify(name) === simplify(wanted)) || contact.e164 === wanted,
  );
  if (matches.length === 1) return matches[0];

  const list = matches.length > 1 ? matches : usable;
  console.log(`\nWhich Signal contact is "${wanted}"?`);
  list.forEach((contact, position) => console.log(`  ${position + 1}. ${describe(contact)}`));
  const choice = list[Number(await ask('Number: ')) - 1];
  if (!choice) throw new Error('No contact chosen');
  return choice;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      backup: { type: 'string' },
      chat: { type: 'string' },
      out: { type: 'string' },
      contact: { type: 'string' },
      me: { type: 'string' },
      tz: { type: 'string' },
      yes: { type: 'boolean' },
    },
  });
  const timeZone = values.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  console.log('WhatsApp to Signal. Everything stays on this computer.\n');
  const { chat, archive, path: chatPath } = await askPath(
    '1. Drag the WhatsApp ZIP into this window and press Enter: ',
    values.chat,
    openChat,
  );
  if (chat.participants.length !== 2) throw new Error('Only a chat between two people can be moved, not a group');
  console.log(`   "${chat.title}", ${chat.messages.length} messages, ${chat.attachmentNames.length} files\n`);

  const { snapshot, path: backupPath } = await askPath(
    '2. Drag the SignalBackups folder into this window and press Enter: ',
    values.backup,
    findSnapshot,
  );
  console.log(`   ${snapshot}`);

  const output = resolvePath(values.out ?? join(dirname(resolvePath(chatPath)), 'Signal Merged'));
  if (existsSync(join(output, 'SignalBackups'))) {
    throw new Error(`${join(output, 'SignalBackups')} already exists from an earlier run. Rename or move it first`);
  }

  const titled = chat.participants.filter(name => simplify(name) === simplify(chat.title));
  let selfName = values.me ?? (titled.length === 1 ? chat.participants.find(name => name !== titled[0]) : undefined);
  if (!selfName) {
    console.log('\nWhich name is yours?');
    chat.participants.forEach((name, position) => console.log(`  ${position + 1}. ${name}`));
    selfName = chat.participants[Number(await ask('Number: ')) - 1];
  }
  if (!selfName || !chat.participants.includes(selfName)) {
    throw new Error(`Your name must be one of: ${chat.participants.join(', ')}`);
  }
  const otherName = chat.participants.find(name => name !== selfName) ?? chat.title;

  const { recoveryKey, backup } = await askKeyAndOpen(backupPath);
  const index = indexBackup(backup.contents.frames);
  console.log(`\nOpened: ${index.items.length} messages, ${index.chats.length} chats, ${index.contacts.length} contacts`);

  const contact = await chooseContact(index.contacts, values.contact ?? otherName);
  console.log(`\nYou in WhatsApp:  ${selfName}`);
  console.log(`Signal contact:   ${describe(contact)}`);
  console.log(`Time zone:        ${timeZone}`);
  console.log(`New backup goes to ${output}. The original is not changed.`);
  if (!values.yes && !/^\s*(?:y|yes|نعم|اه|آه)\s*$/i.test(await ask('Go ahead? (y/n) '))) throw new Error('Stopped, nothing was written');

  const report = await writeMergedBackup(backup, recoveryKey, output, archive, {
    chat,
    contact,
    selfName,
    timeZone,
    onProgress: (done, total) => {
      if (done % 100 === 0 || done === total) process.stdout.write(`\r  ${done}/${total} messages`);
    },
  });

  const { merge } = report;
  const day = (time: number) => (time ? new Date(time).toLocaleDateString('en-GB', { timeZone }) : '-');
  console.log('\n\nDone. The new backup was opened again from disk and checked.');
  console.log(`  Messages added:     ${merge.added}  (${day(merge.firstDate)} to ${day(merge.lastDate)})`);
  console.log(`  With media:         ${merge.addedMedia}`);
  if (merge.skippedDuplicates) console.log(`  Already there:      ${merge.skippedDuplicates}`);
  if (merge.skippedSystem) console.log(`  WhatsApp notices:   ${merge.skippedSystem} (left out)`);
  if (merge.skippedEmpty) console.log(`  Empty in the export: ${merge.skippedEmpty} (WhatsApp wrote a name and a time, nothing else)`);
  if (merge.omittedMedia) console.log(`  Media WhatsApp left out of the export: ${merge.omittedMedia}`);
  if (merge.missingFiles.length) console.log(`  Files missing from the ZIP: ${merge.missingFiles.join(', ')}`);
  console.log(`  Media files checked: ${report.checkedMedia}`);
  report.warnings.slice(0, 10).forEach(warning => console.log(`  Note: ${warning}`));
  if (report.warnings.length > 10) console.log(`  Note: ${report.warnings.length - 10} more of the same kind`);
  console.log(`\n${report.target}`);
}

main()
  .catch((error: unknown) => {
    console.error(`\n${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  })
  .finally(() => terminal.close());
