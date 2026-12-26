import { describe, expect, it } from 'vitest';
import {
  AND2,
  AND2_VIA_NAND,
  NAND2,
  NOR2,
  NOT,
  OR2,
  OR2_VIA_NOR,
  XOR2,
  XOR2_VIA_4NAND,
} from './primitives';
import type { Bit } from '../core/types';

// Independent truth tables transcribed from MD files/CIRCUITS.md section 4.
const NOT_TABLE: readonly (readonly [Bit, Bit])[] = [
  [0, 1],
  [1, 0],
  ['X', 'X'],
];

const AND2_TABLE: readonly (readonly [Bit, Bit, Bit])[] = [
  [0, 0, 0],
  [0, 1, 0],
  [0, 'X', 0],
  [1, 0, 0],
  [1, 1, 1],
  [1, 'X', 'X'],
  ['X', 0, 0],
  ['X', 1, 'X'],
  ['X', 'X', 'X'],
];

const OR2_TABLE: readonly (readonly [Bit, Bit, Bit])[] = [
  [0, 0, 0],
  [0, 1, 1],
  [0, 'X', 'X'],
  [1, 0, 1],
  [1, 1, 1],
  [1, 'X', 1],
  ['X', 0, 'X'],
  ['X', 1, 1],
  ['X', 'X', 'X'],
];

const NAND2_TABLE: readonly (readonly [Bit, Bit, Bit])[] = [
  [0, 0, 1],
  [0, 1, 1],
  [0, 'X', 1],
  [1, 0, 1],
  [1, 1, 0],
  [1, 'X', 'X'],
  ['X', 0, 1],
  ['X', 1, 'X'],
  ['X', 'X', 'X'],
];

const NOR2_TABLE: readonly (readonly [Bit, Bit, Bit])[] = [
  [0, 0, 1],
  [0, 1, 0],
  [0, 'X', 'X'],
  [1, 0, 0],
  [1, 1, 0],
  [1, 'X', 0],
  ['X', 0, 'X'],
  ['X', 1, 0],
  ['X', 'X', 'X'],
];

const XOR2_TABLE: readonly (readonly [Bit, Bit, Bit])[] = [
  [0, 0, 0],
  [0, 1, 1],
  [0, 'X', 'X'],
  [1, 0, 1],
  [1, 1, 0],
  [1, 'X', 'X'],
  ['X', 0, 'X'],
  ['X', 1, 'X'],
  ['X', 'X', 'X'],
];

describe('3-state primitive gates (exhaustive)', () => {
  it('verifies NOT (3 rows)', () => {
    for (const [a, expected] of NOT_TABLE) {
      expect(NOT(a)).toBe(expected);
    }
  });

  it('verifies AND2 and AND2_VIA_NAND (9 rows)', () => {
    for (const [a, b, expected] of AND2_TABLE) {
      expect(AND2(a, b)).toBe(expected);
      expect(AND2_VIA_NAND(a, b)).toBe(expected);
    }
  });

  it('verifies OR2 and OR2_VIA_NOR (9 rows)', () => {
    for (const [a, b, expected] of OR2_TABLE) {
      expect(OR2(a, b)).toBe(expected);
      expect(OR2_VIA_NOR(a, b)).toBe(expected);
    }
  });

  it('verifies NAND2 (9 rows)', () => {
    for (const [a, b, expected] of NAND2_TABLE) {
      expect(NAND2(a, b)).toBe(expected);
    }
  });

  it('verifies NOR2 (9 rows)', () => {
    for (const [a, b, expected] of NOR2_TABLE) {
      expect(NOR2(a, b)).toBe(expected);
    }
  });

  it('verifies XOR2 and XOR2_VIA_4NAND (9 rows)', () => {
    for (const [a, b, expected] of XOR2_TABLE) {
      expect(XOR2(a, b)).toBe(expected);
      expect(XOR2_VIA_4NAND(a, b)).toBe(expected);
    }
  });

  it('rejects invalid input bits', () => {
    expect(() => NOT('Z' as unknown as Bit)).toThrow(RangeError);
    expect(() => AND2(0, 2 as unknown as Bit)).toThrow(RangeError);
  });
});
