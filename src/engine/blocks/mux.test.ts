import { describe, expect, it } from 'vitest';
import { fromMsbString } from '../core/format-bits';
import type { Bit } from '../core/types';
import { mux2, mux8, mux8Bus } from './mux';
import type { Mux8Bits, Mux8Buses } from './mux';

describe('mux2, mux8, and strict mux8Bus', () => {
  it('verifies all 27 3-state mux2 combinations (0,0,X === 0 and 1,1,X === X)', () => {
    const bits: readonly Bit[] = [0, 1, 'X'];
    for (const a of bits) {
      for (const b of bits) {
        for (const sel of bits) {
          const got = mux2(a, b, sel);
          if (sel === 0) expect(got).toBe(a);
          else if (sel === 1) expect(got).toBe(b);
          else {
            // 4-NAND mux2 preserves common 0 (NAND2(0, X) = 1 -> NAND2(1, 1) = 0);
            // common 1 produces 'X' (NAND2(1, X) = 'X' -> NAND2('X', 'X') = 'X').
            if (a === 0 && b === 0) expect(got).toBe(0);
            else expect(got).toBe('X');
          }
        }
      }
    }
  });

  it('routes every binary selector 0..7 in mux8', () => {
    const ch: Mux8Bits = [0, 1, 0, 1, 1, 0, 'X', 1];
    for (let s = 0; s < 8; s += 1) {
      const sel = fromMsbString(s.toString(2).padStart(3, '0'), 3);
      expect(mux8(ch, sel)).toBe(ch[s]);
    }
  });

  it('forces all-X in mux8Bus whenever sel contains X, even on all-zero inputs', () => {
    const zeros: Mux8Buses = [
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
    ];
    expect(mux8Bus(zeros, fromMsbString('01X', 3))).toEqual(fromMsbString('XXXX', 4));
    expect(mux8Bus(zeros, fromMsbString('X00', 3))).toEqual(fromMsbString('XXXX', 4));

    const buses: Mux8Buses = [
      fromMsbString('0001', 4),
      fromMsbString('0010', 4),
      fromMsbString('0011', 4),
      fromMsbString('0100', 4),
      fromMsbString('0101', 4),
      fromMsbString('0110', 4),
      fromMsbString('0111', 4),
      fromMsbString('1000', 4),
    ];
    for (let s = 0; s < 8; s += 1) {
      expect(mux8Bus(buses, fromMsbString(s.toString(2).padStart(3, '0'), 3))).toEqual(
        buses[s],
      );
    }
  });
});
