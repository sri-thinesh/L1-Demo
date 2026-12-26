import { describe, expect, it } from 'vitest';
import {
  assertBit,
  assertWidth,
  cloneVector,
  deriveClockEdge,
  freezeVector,
  getBitAt,
  hasUnknown,
  isBit,
  makeUnknownVector,
  makeZeroVector,
  vectorsEqual,
} from './logic3';
import type { Bit } from './types';

describe('logic3 helpers', () => {
  it('validates 3-state bits accurately', () => {
    expect(isBit(0)).toBe(true);
    expect(isBit(1)).toBe(true);
    expect(isBit('X')).toBe(true);
    expect(isBit('0')).toBe(false);
    expect(isBit('x')).toBe(false);
    expect(isBit(2)).toBe(false);
    expect(isBit(null)).toBe(false);
    expect(isBit(undefined)).toBe(false);
    expect(() => assertBit('A', 1)).not.toThrow();
    expect(() => assertBit('A', 'Z')).toThrow(RangeError);
  });

  it('detects unknown bits and checks equality element-wise', () => {
    expect(hasUnknown([0, 1, 0, 1])).toBe(false);
    expect(hasUnknown([0, 'X', 1, 0])).toBe(true);
    expect(vectorsEqual([0, 1, 'X', 1], [0, 1, 'X', 1])).toBe(true);
    expect(vectorsEqual([0, 1, 'X', 1], [0, 1, 0, 1])).toBe(false);
    expect(vectorsEqual([0, 1], [0, 1, 0])).toBe(false);
  });

  it('clones and freezes immutable vectors without aliasing', () => {
    const src: Bit[] = [0, 1, 'X', 1];
    const cloned = cloneVector(src);
    const frozen = freezeVector(src);
    src[0] = 1;
    expect(cloned).toEqual([0, 1, 'X', 1]);
    expect(frozen).toEqual([0, 1, 'X', 1]);
    expect(Object.isFrozen(cloned)).toBe(true);
    expect(Object.isFrozen(frozen)).toBe(true);
    expect(() => freezeVector([0, 2 as unknown as Bit])).toThrow(RangeError);
  });

  it('validates vector widths and safe bit indexing', () => {
    expect(() => assertWidth('A', [0, 1, 1, 0], 4)).not.toThrow();
    expect(() => assertWidth('A', [0, 1], 4)).toThrow(RangeError);
    expect(() => assertWidth('A', [0, 1], 0)).toThrow(RangeError);
    expect(() => assertWidth('A', [0, 'bad' as unknown as Bit], 2)).toThrow(RangeError);

    expect(getBitAt([0, 1, 'X', 1], 0, 'A')).toBe(0);
    expect(getBitAt([0, 1, 'X', 1], 2, 'A')).toBe('X');
    expect(() => getBitAt([0, 1], -1, 'A')).toThrow(RangeError);
    expect(() => getBitAt([0, 1], 2, 'A')).toThrow(RangeError);
    expect(() => getBitAt([0, 1], 0.5, 'A')).toThrow(RangeError);
  });

  it('creates zero and unknown vectors with valid positive widths', () => {
    expect(makeZeroVector(4)).toEqual([0, 0, 0, 0]);
    expect(makeUnknownVector(3)).toEqual(['X', 'X', 'X']);
    expect(Object.isFrozen(makeZeroVector(1))).toBe(true);
    expect(Object.isFrozen(makeUnknownVector(1))).toBe(true);
    expect(() => makeZeroVector(0)).toThrow(RangeError);
    expect(() => makeUnknownVector(-2)).toThrow(RangeError);
    expect(() => makeUnknownVector(1.5)).toThrow(RangeError);
  });

  it('derives clock edges across all 9 3-state pairs', () => {
    const bits: readonly Bit[] = [0, 1, 'X'];
    for (const prev of bits) {
      for (const next of bits) {
        const expected =
          prev === 0 && next === 1
            ? 'rising'
            : prev === 1 && next === 0
              ? 'falling'
              : 'none';
        expect(deriveClockEdge(prev, next)).toBe(expected);
      }
    }
    expect(() => deriveClockEdge(0, 'Z' as unknown as Bit)).toThrow(RangeError);
  });
});
