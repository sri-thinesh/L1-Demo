import { assertBit, hasUnknown } from './logic3';
import type { Bit, BitVector } from './types';

function assertNonEmpty(vector: BitVector): void {
  if (vector.length < 1) {
    throw new RangeError('BitVector must contain at least 1 bit.');
  }
  if (vector.length > 30) {
    throw new RangeError(
      `BitVector width ${vector.length} exceeds safe 30-bit integer conversion limit.`,
    );
  }
  for (let i = 0; i < vector.length; i += 1) {
    assertBit(`bit[${i}]`, vector[i]);
  }
}

/** Parses an MSB-first string of '0', '1', and 'X' into an LSB-first BitVector. */
export function fromMsbString(str: string, expectedWidth?: number): BitVector {
  if (str.length === 0) {
    throw new RangeError('Bit string must not be empty.');
  }
  if (expectedWidth !== undefined && str.length !== expectedWidth) {
    throw new RangeError(
      `Expected bit string of width ${expectedWidth}, got ${str.length} ('${str}').`,
    );
  }
  const result: Bit[] = [];
  for (let i = str.length - 1; i >= 0; i -= 1) {
    const ch = str[i];
    if (ch === '0') {
      result.push(0);
    } else if (ch === '1') {
      result.push(1);
    } else if (ch === 'X') {
      result.push('X');
    } else {
      throw new RangeError(
        `Invalid bit character '${String(ch)}' in '${str}': only '0', '1', and 'X' are allowed.`,
      );
    }
  }
  return Object.freeze(result);
}

/** Returns an MSB-first per-bit string ('0', '1', 'X'). */
export function toThreeStateString(vector: BitVector): string {
  assertNonEmpty(vector);
  let out = '';
  for (let i = vector.length - 1; i >= 0; i -= 1) {
    const bit = vector[i];
    out += bit === 'X' ? 'X' : bit === 1 ? '1' : '0';
  }
  return out;
}

/** Returns an MSB-first binary string (preserves 'X' per CIRCUITS.md section 1 rule 5). */
export function toBinaryString(vector: BitVector): string {
  return toThreeStateString(vector);
}

/** Returns unsigned integer value, or null if any bit is 'X'. */
export function toUnsignedInt(vector: BitVector): number | null {
  assertNonEmpty(vector);
  if (hasUnknown(vector)) return null;
  let value = 0;
  for (let i = vector.length - 1; i >= 0; i -= 1) {
    value = value * 2 + (vector[i] === 1 ? 1 : 0);
  }
  return value;
}

/** Returns two's-complement signed integer value, or null if any bit is 'X'. */
export function toSignedInt(vector: BitVector): number | null {
  const unsigned = toUnsignedInt(vector);
  if (unsigned === null) return null;
  const msb = vector[vector.length - 1];
  if (msb === 1) {
    return unsigned - 2 ** vector.length;
  }
  return unsigned;
}

/** Returns uppercase zero-padded hex string, or 'X' if any bit is 'X'. */
export function toHexString(vector: BitVector): string {
  const unsigned = toUnsignedInt(vector);
  if (unsigned === null) return 'X';
  const digits = Math.ceil(vector.length / 4);
  return unsigned.toString(16).toUpperCase().padStart(digits, '0');
}
