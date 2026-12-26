import { describe, expect, it } from 'vitest';
import {
  fromMsbString,
  toBinaryString,
  toHexString,
  toSignedInt,
  toThreeStateString,
  toUnsignedInt,
} from './format-bits';
import type { Bit } from './types';

describe('format-bits conversions', () => {
  it('maps MSB-first strings to LSB-first BitVectors and back', () => {
    const vec = fromMsbString('1X10', 4);
    expect(vec).toEqual([0, 1, 'X', 1]);
    expect(Object.isFrozen(vec)).toBe(true);
    expect(toBinaryString(vec)).toBe('1X10');
    expect(toThreeStateString(vec)).toBe('1X10');
  });

  it('rejects empty strings, lowercase x, invalid chars, and width mismatches', () => {
    expect(() => fromMsbString('')).toThrow(RangeError);
    expect(() => fromMsbString('1x10')).toThrow(RangeError);
    expect(() => fromMsbString('10Z0')).toThrow(RangeError);
    expect(() => fromMsbString('010', 4)).toThrow(RangeError);
    expect(() => toBinaryString([])).toThrow(RangeError);
    expect(() => toUnsignedInt([])).toThrow(RangeError);
    expect(() => toUnsignedInt(Array.from({ length: 31 }, (): Bit => 0))).toThrow(
      RangeError,
    );
    expect(() => toBinaryString([0, 2 as unknown as Bit])).toThrow(RangeError);
  });

  it('converts all 16 4-bit binary vectors accurately across formats', () => {
    for (let n = 0; n < 16; n += 1) {
      const bin = n.toString(2).padStart(4, '0');
      const vec = fromMsbString(bin, 4);
      const expectedSigned = n >= 8 ? n - 16 : n;
      expect(toBinaryString(vec)).toBe(bin);
      expect(toThreeStateString(vec)).toBe(bin);
      expect(toUnsignedInt(vec)).toBe(n);
      expect(toSignedInt(vec)).toBe(expectedSigned);
      expect(toHexString(vec)).toBe(n.toString(16).toUpperCase());
    }
  });

  it('handles 1-bit through 8-bit widths and zero-pads hex digits', () => {
    expect(toUnsignedInt(fromMsbString('1', 1))).toBe(1);
    expect(toSignedInt(fromMsbString('1', 1))).toBe(-1);
    expect(toSignedInt(fromMsbString('0', 1))).toBe(0);
    expect(toHexString(fromMsbString('00001010', 8))).toBe('0A');
    expect(toUnsignedInt(fromMsbString('11111111', 8))).toBe(255);
    expect(toSignedInt(fromMsbString('11111111', 8))).toBe(-1);
    expect(toSignedInt(fromMsbString('10000000', 8))).toBe(-128);
    expect(toSignedInt(fromMsbString('01111111', 8))).toBe(127);
  });

  it('returns null / X for partial unknown vectors per CIRCUITS.md section 1 rule 5', () => {
    const partial = fromMsbString('1X10', 4);
    expect(toUnsignedInt(partial)).toBeNull();
    expect(toSignedInt(partial)).toBeNull();
    expect(toHexString(partial)).toBe('X');
    expect(toBinaryString(partial)).toBe('1X10');
    expect(toThreeStateString(partial)).toBe('1X10');

    const allX = fromMsbString('XXXX', 4);
    expect(toUnsignedInt(allX)).toBeNull();
    expect(toSignedInt(allX)).toBeNull();
    expect(toHexString(allX)).toBe('X');
  });
});
