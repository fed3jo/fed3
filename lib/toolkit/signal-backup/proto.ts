/**
 * Just enough protobuf for Signal's backup frames. Frames we do not change are copied byte for byte,
 * so fields added by newer Signal versions survive without us knowing about them.
 */

export type Bytes = Uint8Array<ArrayBuffer>;

export type ProtoField =
  | { no: number; wire: 0; value: bigint }
  | { no: number; wire: 1 | 2 | 5; value: Bytes };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function readVarint(data: Bytes, offset: number): { value: bigint; next: number } {
  let value = 0n;
  let shift = 0n;
  let next = offset;
  for (;;) {
    if (next >= data.length) throw new Error('Truncated varint');
    const byte = data[next++];
    value |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value: BigInt.asUintN(64, value), next };
    shift += 7n;
    if (shift > 63n) throw new Error('Varint is too long');
  }
}

export function encodeVarint(input: number | bigint): Bytes {
  let value = BigInt.asUintN(64, BigInt(input));
  const out: number[] = [];
  while (value > 0x7fn) {
    out.push(Number(value & 0x7fn) | 0x80);
    value >>= 7n;
  }
  out.push(Number(value));
  return new Uint8Array(out);
}

export function concatBytes(parts: readonly Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function readFields(data: Bytes): ProtoField[] {
  const fields: ProtoField[] = [];
  let offset = 0;
  while (offset < data.length) {
    const tag = readVarint(data, offset);
    offset = tag.next;
    const no = Number(tag.value >> 3n);
    const wire = Number(tag.value & 7n);
    if (no === 0) throw new Error('Invalid protobuf field number');

    if (wire === 0) {
      const varint = readVarint(data, offset);
      fields.push({ no, wire, value: varint.value });
      offset = varint.next;
      continue;
    }

    let length: number;
    if (wire === 2) {
      const prefix = readVarint(data, offset);
      length = Number(prefix.value);
      offset = prefix.next;
    } else if (wire === 1) {
      length = 8;
    } else if (wire === 5) {
      length = 4;
    } else {
      throw new Error(`Unsupported protobuf wire type ${wire}`);
    }
    if (offset + length > data.length) throw new Error('Truncated protobuf field');
    fields.push({ no, wire, value: data.subarray(offset, offset + length) });
    offset += length;
  }
  return fields;
}

/** Last value wins for a repeated scalar, as protobuf requires. */
export function getUint(fields: readonly ProtoField[], no: number): bigint | null {
  const field = fields.findLast(f => f.no === no);
  return field?.wire === 0 ? field.value : null;
}

export function getBytes(fields: readonly ProtoField[], no: number): Bytes | null {
  const field = fields.findLast(f => f.no === no);
  return field?.wire === 2 ? field.value : null;
}

export function getAllBytes(fields: readonly ProtoField[], no: number): Bytes[] {
  return fields.flatMap(f => (f.no === no && f.wire === 2 ? [f.value] : []));
}

export function getString(fields: readonly ProtoField[], no: number): string {
  const value = getBytes(fields, no);
  return value ? decoder.decode(value) : '';
}

export function getMessage(fields: readonly ProtoField[], no: number): ProtoField[] | null {
  const value = getBytes(fields, no);
  return value ? readFields(value) : null;
}

export class ProtoWriter {
  private readonly parts: Uint8Array[] = [];

  uint(no: number, value: number | bigint): this {
    this.parts.push(encodeVarint((BigInt(no) << 3n) | 0n), encodeVarint(value));
    return this;
  }

  bytes(no: number, value: Uint8Array): this {
    this.parts.push(encodeVarint((BigInt(no) << 3n) | 2n), encodeVarint(value.length), value);
    return this;
  }

  string(no: number, value: string): this {
    return this.bytes(no, encoder.encode(value));
  }

  /** An empty message is still written: inside a oneof its presence is the value. */
  message(no: number, value: ProtoWriter): this {
    return this.bytes(no, value.finish());
  }

  finish(): Bytes {
    return concatBytes(this.parts);
  }
}

/** Splits a stream of varint-length-prefixed messages, the framing used by both `main` and `files`. */
export function splitDelimited(data: Bytes): Bytes[] {
  const out: Bytes[] = [];
  let offset = 0;
  while (offset < data.length) {
    const prefix = readVarint(data, offset);
    const end = prefix.next + Number(prefix.value);
    if (end > data.length) throw new Error('Truncated backup frame');
    out.push(data.subarray(prefix.next, end));
    offset = end;
  }
  return out;
}

export function joinDelimited(messages: readonly Uint8Array[]): Bytes {
  return concatBytes(messages.flatMap(message => [encodeVarint(message.length), message]));
}
