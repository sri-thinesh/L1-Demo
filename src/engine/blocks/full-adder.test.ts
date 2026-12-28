import { describe, expect, it } from 'vitest';
import { fromMsbString } from '../core/format-bits';
import type { Bit } from '../core/types';
import { evaluateAdder4Bit, evaluateFullAdder, evaluateSubCtrl } from './full-adder';

describe('full-adder and 4-bit ripple adder', () => {
  it('matches all 27 3-state full-adder rows per exact gate equation', () => {
    const bits: readonly Bit[] = [0, 1, 'X'];
    for (const a of bits) {
      for (const b of bits) {
        for (const cin of bits) {
          const res = evaluateFullAdder(a, b, cin);
          // Independent reference matching CIRCUITS.md section 4 equation
          const p: Bit = a === 'X' || b === 'X' ? 'X' : a === b ? 0 : 1;
          const sum: Bit = p === 'X' || cin === 'X' ? 'X' : p === cin ? 0 : 1;
          const ab: Bit = a === 0 || b === 0 ? 0 : a === 1 && b === 1 ? 1 : 'X';
          const cp: Bit = cin === 0 || p === 0 ? 0 : cin === 1 && p === 1 ? 1 : 'X';
          const cout: Bit = ab === 1 || cp === 1 ? 1 : ab === 0 && cp === 0 ? 0 : 'X';
          expect(res).toEqual({ p, sum, cout });
        }
      }
    }
  });

  it('verifies carry-generate, carry-kill, propagate, and Kleene X-pessimism', () => {
    expect(evaluateFullAdder(1, 1, 'X')).toEqual({ p: 0, sum: 'X', cout: 1 });
    expect(evaluateFullAdder(0, 0, 'X')).toEqual({ p: 0, sum: 'X', cout: 0 });
    expect(evaluateFullAdder(1, 0, 'X')).toEqual({ p: 1, sum: 'X', cout: 'X' });
    // Exact gate equation yields 'X' (not majority 1).
    expect(evaluateFullAdder(1, 'X', 1)).toEqual({ p: 'X', sum: 'X', cout: 'X' });
  });

  it('handles SUB_EN inversion and unknown OP guard', () => {
    const addCtrl = evaluateSubCtrl(fromMsbString('000', 3), fromMsbString('0101', 4));
    expect(addCtrl.subEn).toEqual([0]);
    expect(addCtrl.c0).toEqual([0]);
    expect(addCtrl.bEff).toEqual(fromMsbString('0101', 4));

    const subCtrl = evaluateSubCtrl(fromMsbString('001', 3), fromMsbString('0101', 4));
    expect(subCtrl.subEn).toEqual([1]);
    expect(subCtrl.c0).toEqual([1]);
    expect(subCtrl.bEff).toEqual(fromMsbString('1010', 4));

    const unkCtrl = evaluateSubCtrl(fromMsbString('01X', 3), fromMsbString('0101', 4));
    expect(unkCtrl.subEn).toEqual(['X']);
    expect(unkCtrl.c0).toEqual(['X']);
    expect(unkCtrl.bEff).toEqual(fromMsbString('XXXX', 4));
  });

  it('ripples carries accurately across 1111 + 0001 and 0111 + 0001', () => {
    const max = evaluateAdder4Bit(fromMsbString('1111', 4), fromMsbString('0001', 4), 0);
    expect(max.sum).toEqual(fromMsbString('0000', 4));
    expect([max.c1, max.c2, max.c3, max.c4]).toEqual([1, 1, 1, 1]);

    const ovf = evaluateAdder4Bit(fromMsbString('0111', 4), fromMsbString('0001', 4), 0);
    expect(ovf.sum).toEqual(fromMsbString('1000', 4));
    expect([ovf.c1, ovf.c2, ovf.c3, ovf.c4]).toEqual([1, 1, 1, 0]);
  });
});
