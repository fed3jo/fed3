/**
 * The encrypted container of Signal's folder backups ("SignalBackups/signal-backup-…").
 * Written from Signal's public source: LocalArchiver, EncryptedBackupWriter, AttachmentCipherOutputStream
 * (Signal-Android) and BackupKey / MessageBackupKey (libsignal).
 */

import {
  concatBytes,
  getMessage,
  getBytes,
  getString,
  getUint,
  joinDelimited,
  ProtoWriter,
  readFields,
  splitDelimited,
  type Bytes,
} from './proto';

export const SUPPORTED_METADATA_VERSION = 1;

const IV_LENGTH = 16;
const MAC_LENGTH = 32;
const encoder = new TextEncoder();

export class WrongRecoveryKeyError extends Error {
  constructor() {
    super('The recovery key does not open this backup');
    this.name = 'WrongRecoveryKeyError';
  }
}

export type MessageKeys = { hmacKey: Bytes; aesKey: Bytes };

export function randomBytes(length: number): Bytes {
  return crypto.getRandomValues(new Uint8Array(length));
}

export function toHex(data: Uint8Array): string {
  return Array.from(data, byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256(data: Bytes): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

async function hkdf(inputKey: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', inputKey, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
}

async function aesCbc(direction: 'encrypt' | 'decrypt', rawKey: Bytes, iv: Bytes, data: Bytes): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-CBC', false, [direction]);
  return new Uint8Array(await crypto.subtle[direction]({ name: 'AES-CBC', iv }, key, data));
}

async function hmacKey(raw: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** Layout shared by `main` and by every media file: IV, AES-256-CBC ciphertext, HMAC-SHA256 of both. */
async function sealBox(plaintext: Bytes, keys: MessageKeys): Promise<Bytes> {
  const iv = randomBytes(IV_LENGTH);
  const body = concatBytes([iv, await aesCbc('encrypt', keys.aesKey, iv, plaintext)]);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(keys.hmacKey), body));
  return concatBytes([body, mac]);
}

async function openBox(sealed: Bytes, keys: MessageKeys): Promise<Bytes | null> {
  if (sealed.length < IV_LENGTH + 16 + MAC_LENGTH) return null;
  const body = sealed.subarray(0, sealed.length - MAC_LENGTH);
  const mac = sealed.subarray(sealed.length - MAC_LENGTH);
  if (!(await crypto.subtle.verify('HMAC', await hmacKey(keys.hmacKey), mac, body))) return null;
  return aesCbc('decrypt', keys.aesKey, body.slice(0, IV_LENGTH), body.subarray(IV_LENGTH));
}

/** Accepts the key as Signal shows it: groups, any case, "#" for the letter O and "=" for zero. */
export function normalizeRecoveryKey(input: string): string | null {
  const key = input.replace(/[\s-]/g, '').replaceAll('#', 'o').replaceAll('=', '0').toLowerCase();
  return /^[a-z0-9]{64}$/.test(key) ? key : null;
}

export async function deriveBackupKey(recoveryKey: string): Promise<Bytes> {
  return hkdf(encoder.encode(recoveryKey), encoder.encode('20240801_SIGNAL_BACKUP_KEY'), 32);
}

export async function deriveBackupId(backupKey: Bytes, aci: Bytes): Promise<Bytes> {
  return hkdf(backupKey, concatBytes([encoder.encode('20241024_SIGNAL_BACKUP_ID:'), aci]), 16);
}

export async function deriveMessageKeys(backupKey: Bytes, backupId: Bytes): Promise<MessageKeys> {
  const info = concatBytes([encoder.encode('20241007_SIGNAL_BACKUP_ENCRYPT_MESSAGE_BACKUP:'), backupId]);
  const derived = await hkdf(backupKey, info, 64);
  return { hmacKey: derived.slice(0, 32), aesKey: derived.slice(32) };
}

/** AES-256-CTR is its own inverse, so this both hides and reveals the backup ID. */
async function cryptBackupId(backupKey: Bytes, iv: Bytes, data: Bytes): Promise<Bytes> {
  const metadataKey = await hkdf(backupKey, encoder.encode('20241011_SIGNAL_LOCAL_BACKUP_METADATA_KEY'), 32);
  const key = await crypto.subtle.importKey('raw', metadataKey, 'AES-CTR', false, ['encrypt']);
  const counter = concatBytes([iv, new Uint8Array(4)]);
  return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CTR', counter, length: 32 }, key, data));
}

export async function readMetadata(
  metadata: Bytes,
  recoveryKey: string,
): Promise<{ backupKey: Bytes; backupId: Bytes; messageKeys: MessageKeys }> {
  const fields = readFields(metadata);
  const version = Number(getUint(fields, 1) ?? 0n);
  if (version > SUPPORTED_METADATA_VERSION) throw new Error(`Backup format version ${version} is newer than this tool`);
  const encryptedId = getMessage(fields, 2);
  const iv = encryptedId && getBytes(encryptedId, 1);
  const cipherId = encryptedId && getBytes(encryptedId, 2);
  if (iv?.length !== 12 || cipherId?.length !== 16) throw new Error('The backup metadata file is damaged');

  const backupKey = await deriveBackupKey(recoveryKey);
  const backupId = await cryptBackupId(backupKey, iv, cipherId);
  return { backupKey, backupId, messageKeys: await deriveMessageKeys(backupKey, backupId) };
}

export async function writeMetadata(backupKey: Bytes, backupId: Bytes): Promise<Bytes> {
  const iv = randomBytes(12);
  const encryptedId = new ProtoWriter().bytes(1, iv).bytes(2, await cryptBackupId(backupKey, iv, backupId));
  return new ProtoWriter().uint(1, SUPPORTED_METADATA_VERSION).message(2, encryptedId).finish();
}

async function pipe(data: Bytes, transform: CompressionStream | DecompressionStream): Promise<Bytes> {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(transform)).arrayBuffer());
}

/**
 * Signal pads the gzip stream with zeros. Browsers reject anything after the end of a gzip stream, and the
 * stream's own length trailer can end in zeros too, so the right cut is found by adding zeros back one by one.
 */
async function gunzipPadded(data: Bytes): Promise<Bytes> {
  let end = data.length;
  while (end > 0 && data[end - 1] === 0) end -= 1;
  for (let cut = end; cut <= Math.min(end + 8, data.length); cut += 1) {
    try {
      return await pipe(data.slice(0, cut), new DecompressionStream('gzip'));
    } catch {
      // Cut too early: the trailer still misses a zero
    }
  }
  throw new Error('The backup is damaged: it cannot be decompressed');
}

/** Same size buckets as Signal's PaddingInputStream. */
export function paddedSize(size: number): number {
  if (size <= 1) return 541;
  return Math.max(541, Math.floor(1.05 ** Math.ceil(Math.log(size) / Math.log(1.05))));
}

function padWithZeros(data: Bytes): Bytes {
  const out = new Uint8Array(Math.max(data.length, paddedSize(data.length)));
  out.set(data);
  return out;
}

export type BackupContents = { info: Bytes; frames: Bytes[] };

const CLOUD_MAGIC = encoder.encode('SBACKUP');

export async function openMain(main: Bytes, keys: MessageKeys): Promise<BackupContents> {
  // Cloud backups also need a secret that only Signal's servers hand out during a restore
  if (CLOUD_MAGIC.every((byte, index) => main[index] === byte)) {
    throw new Error('This is a Signal cloud backup, not an on-device backup');
  }
  const compressed = await openBox(main, keys);
  if (!compressed) throw new WrongRecoveryKeyError();
  const [info, ...frames] = splitDelimited(await gunzipPadded(compressed));
  if (!info) throw new Error('The backup is empty');
  return { info, frames };
}

export async function sealMain(contents: BackupContents, keys: MessageKeys): Promise<Bytes> {
  const compressed = await pipe(joinDelimited([contents.info, ...contents.frames]), new CompressionStream('gzip'));
  return sealBox(padWithZeros(compressed), keys);
}

export function readFilesList(files: Bytes): string[] {
  return splitDelimited(files).map(frame => getString(readFields(frame), 1)).filter(Boolean);
}

export function writeFilesList(mediaNames: Iterable<string>): Bytes {
  return joinDelimited(Array.from(mediaNames, name => new ProtoWriter().string(1, name).finish()));
}

export async function localMediaName(plaintextHash: Bytes, localKey: Bytes): Promise<string> {
  return toHex(await sha256(concatBytes([plaintextHash, localKey])));
}

/** Media keys are the other way round from message keys: AES first, HMAC second. */
function mediaKeys(localKey: Bytes): MessageKeys {
  if (localKey.length !== 64) throw new Error('A media key must be 64 bytes');
  return { aesKey: localKey.slice(0, 32), hmacKey: localKey.slice(32) };
}

export async function sealMedia(plaintext: Bytes, localKey: Bytes): Promise<Bytes> {
  return sealBox(padWithZeros(plaintext), mediaKeys(localKey));
}

/** Returns null when the file does not match its key, was altered, or is shorter than promised. */
export async function openMedia(sealed: Bytes, localKey: Bytes, size: number): Promise<Bytes | null> {
  const padded = await openBox(sealed, mediaKeys(localKey));
  return padded && padded.length >= size ? padded.slice(0, size) : null;
}
