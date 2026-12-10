import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
  deriveBackupId,
  deriveBackupKey,
  deriveMessageKeys,
  localMediaName,
  normalizeRecoveryKey,
  openMain,
  openMedia,
  paddedSize,
  randomBytes,
  readFilesList,
  readMetadata,
  sealMain,
  sealMedia,
  sha256,
  toHex,
  writeFilesList,
  writeMetadata,
  WrongRecoveryKeyError,
} from '../lib/toolkit/signal-backup/container';
import { getMessage, getUint, readFields } from '../lib/toolkit/signal-backup/proto';

const FIXTURES = join(__dirname, 'fixtures', 'signal-backup');
const fixture = (name: string) => new Uint8Array(readFileSync(join(FIXTURES, name)));
const fromHex = (hex: string) => new Uint8Array(Buffer.from(hex, 'hex'));

// Public values from libsignal's own tests (account-keys/src/backup.rs, message-backup/src/key.rs)
const VECTOR_KEY = 'dtjs858asj6tv0jzsqrsmj0ubp335pisj98e9ssnss8myoc08drhtcktyawvx45l';
const FIXTURE_KEY = 'm'.repeat(64);
const FIXTURE_ACI = fromHex('11'.repeat(16));

async function fixtureKeys() {
  const backupKey = await deriveBackupKey(FIXTURE_KEY);
  return deriveMessageKeys(backupKey, await deriveBackupId(backupKey, FIXTURE_ACI));
}

test.describe('Signal folder backup container', () => {
  test('derives the same keys as libsignal', async () => {
    const backupKey = await deriveBackupKey(VECTOR_KEY);
    expect(toHex(backupKey)).toBe('ea26a2ddb5dba5ef9e34e1b8dea1f5ae7f255306a6d2d883e542306eaa9fe985');
    const backupId = await deriveBackupId(backupKey, fromHex('659aa5f4a28dfcc11ea1b997537a3d95'));
    expect(toHex(backupId)).toBe('8a624fbc45379043f39f1391cddc5fe8');
    const keys = await deriveMessageKeys(backupKey, backupId);
    expect(toHex(keys.hmacKey)).toBe('f425e22a607c529717e1e1b29f9fe139f9d1c7e7d01e371c7753c544a3026649');
    expect(toHex(keys.aesKey)).toBe('e143f4ad5668d8bfed2f88562f0693f53bda2c0e55c9d71730f30e24695fd6df');
  });

  test("opens and re-seals Signal's own encrypted on-device sample", async () => {
    const keys = await fixtureKeys();
    const original = await openMain(fixture('legacy-account.binproto.encrypted'), keys);

    const source = readFileSync(join(FIXTURES, 'legacy-account.binproto.encrypted.source.jsonproto'), 'utf8');
    const backupTime = source.match(/"backupTimeMs":\s*"?(\d+)/)?.[1];
    expect(String(getUint(readFields(original.info), 2))).toBe(backupTime);
    expect(getMessage(readFields(original.frames[0]), 1)).not.toBeNull();

    const reopened = await openMain(await sealMain(original, keys), keys);
    expect(reopened).toEqual(original);
  });

  test('names a cloud backup instead of blaming the key', async () => {
    const cloud = fixture('new-account.binproto.encrypted');
    await expect(openMain(cloud, await fixtureKeys())).rejects.toThrow(/cloud backup/);
  });

  test('refuses a wrong key and an altered file', async () => {
    const sealed = fixture('legacy-account.binproto.encrypted');
    const otherKey = await deriveBackupKey('a'.repeat(64));
    const wrong = await deriveMessageKeys(otherKey, await deriveBackupId(otherKey, FIXTURE_ACI));
    await expect(openMain(sealed, wrong)).rejects.toBeInstanceOf(WrongRecoveryKeyError);

    sealed[40] ^= 1;
    await expect(openMain(sealed, await fixtureKeys())).rejects.toBeInstanceOf(WrongRecoveryKeyError);
  });

  test('reads gzip data whose padding and trailer both end in zeros, at many sizes', async () => {
    const keys = await fixtureKeys();
    const info = new Uint8Array([8, 1]);
    for (const size of [0, 1, 255, 256, 600, 5_000, 70_000]) {
      const frames = [randomBytes(Math.min(size, 60_000)), new Uint8Array(size)];
      expect((await openMain(await sealMain({ info, frames }, keys), keys)).frames).toEqual(frames);
    }
  });

  test('hides and recovers the backup ID in the metadata file', async () => {
    const backupKey = await deriveBackupKey(VECTOR_KEY);
    const backupId = randomBytes(16);
    const metadata = await writeMetadata(backupKey, backupId);
    expect(metadata.length).toBe(36);
    expect((await readMetadata(metadata, VECTOR_KEY)).backupId).toEqual(backupId);
  });

  test('seals media with Signal padding and name, and detects the wrong key', async () => {
    const localKey = randomBytes(64);
    for (const size of [1, 541, 10_000]) {
      const plaintext = randomBytes(size);
      const sealed = await sealMedia(plaintext, localKey);
      expect(sealed.length).toBe(16 + (Math.floor(paddedSize(size) / 16) + 1) * 16 + 32);
      expect(await openMedia(sealed, localKey, size)).toEqual(plaintext);
      expect(await openMedia(sealed, randomBytes(64), size)).toBeNull();
      expect(await localMediaName(await sha256(plaintext), localKey)).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(readFilesList(writeFilesList(['ab', 'cd']))).toEqual(['ab', 'cd']);
  });

  test('accepts the recovery key the way Signal displays it', () => {
    const shown = VECTOR_KEY.toUpperCase().replaceAll('O', '#').replaceAll('0', '=').replace(/(.{4})/g, '$1 ');
    expect(normalizeRecoveryKey(shown)).toBe(VECTOR_KEY);
    expect(normalizeRecoveryKey('too short')).toBeNull();
  });
});
