import { describe, expect, it } from 'vitest';
import { evaluateCmosGate } from './cmos-xray';
import type { Bit, RailPathState, TransistorState } from '../core/types';

// All 21 switch-level rows transcribed directly from MD files/CIRCUITS.md section 5.
const NOT_ROWS: readonly (readonly [
  Bit,
  TransistorState,
  TransistorState,
  RailPathState,
  RailPathState,
  Bit,
])[] = [
  [0, 'conducting', 'cutoff', 'on', 'off', 1],
  [1, 'cutoff', 'conducting', 'off', 'on', 0],
  ['X', 'unknown', 'unknown', 'unknown', 'unknown', 'X'],
];

const NAND2_ROWS: readonly (readonly [
  Bit,
  Bit,
  TransistorState,
  TransistorState,
  TransistorState,
  TransistorState,
  RailPathState,
  RailPathState,
  Bit,
])[] = [
  [0, 0, 'conducting', 'conducting', 'cutoff', 'cutoff', 'on', 'off', 1],
  [0, 1, 'conducting', 'cutoff', 'cutoff', 'conducting', 'on', 'off', 1],
  [0, 'X', 'conducting', 'unknown', 'cutoff', 'unknown', 'on', 'off', 1],
  [1, 0, 'cutoff', 'conducting', 'conducting', 'cutoff', 'on', 'off', 1],
  [1, 1, 'cutoff', 'cutoff', 'conducting', 'conducting', 'off', 'on', 0],
  [1, 'X', 'cutoff', 'unknown', 'conducting', 'unknown', 'unknown', 'unknown', 'X'],
  ['X', 0, 'unknown', 'conducting', 'unknown', 'cutoff', 'on', 'off', 1],
  ['X', 1, 'unknown', 'cutoff', 'unknown', 'conducting', 'unknown', 'unknown', 'X'],
  ['X', 'X', 'unknown', 'unknown', 'unknown', 'unknown', 'unknown', 'unknown', 'X'],
];

const NOR2_ROWS: readonly (readonly [
  Bit,
  Bit,
  TransistorState,
  TransistorState,
  TransistorState,
  TransistorState,
  RailPathState,
  RailPathState,
  Bit,
])[] = [
  [0, 0, 'conducting', 'conducting', 'cutoff', 'cutoff', 'on', 'off', 1],
  [0, 1, 'conducting', 'cutoff', 'cutoff', 'conducting', 'off', 'on', 0],
  [0, 'X', 'conducting', 'unknown', 'cutoff', 'unknown', 'unknown', 'unknown', 'X'],
  [1, 0, 'cutoff', 'conducting', 'conducting', 'cutoff', 'off', 'on', 0],
  [1, 1, 'cutoff', 'cutoff', 'conducting', 'conducting', 'off', 'on', 0],
  [1, 'X', 'cutoff', 'unknown', 'conducting', 'unknown', 'off', 'on', 0],
  ['X', 0, 'unknown', 'conducting', 'unknown', 'cutoff', 'unknown', 'unknown', 'X'],
  ['X', 1, 'unknown', 'cutoff', 'unknown', 'conducting', 'off', 'on', 0],
  ['X', 'X', 'unknown', 'unknown', 'unknown', 'unknown', 'unknown', 'unknown', 'X'],
];

describe('CMOS switch-level X-Ray evaluator (all 21 rows)', () => {
  it('matches NOT (3 rows)', () => {
    for (const [a, pA, nA, pullup, pulldown, y] of NOT_ROWS) {
      const res = evaluateCmosGate('NOT', [a]);
      expect(res.gateType).toBe('NOT');
      expect(res.inputs).toEqual([a]);
      expect(res.pmos).toEqual([{ id: 'pA', inputIndex: 0, state: pA }]);
      expect(res.nmos).toEqual([{ id: 'nA', inputIndex: 0, state: nA }]);
      expect(res.pullupPath).toBe(pullup);
      expect(res.pulldownPath).toBe(pulldown);
      expect(res.contention).toBe(false);
      expect(res.floating).toBe(false);
      expect(res.output).toBe(y);
    }
  });

  it('matches NAND2 (9 rows)', () => {
    for (const [a, b, pA, pB, nA, nB, pullup, pulldown, y] of NAND2_ROWS) {
      const res = evaluateCmosGate('NAND2', [a, b]);
      expect(res.gateType).toBe('NAND2');
      expect(res.inputs).toEqual([a, b]);
      expect(res.pmos).toEqual([
        { id: 'pA', inputIndex: 0, state: pA },
        { id: 'pB', inputIndex: 1, state: pB },
      ]);
      expect(res.nmos).toEqual([
        { id: 'nA', inputIndex: 0, state: nA },
        { id: 'nB', inputIndex: 1, state: nB },
      ]);
      expect(res.pullupPath).toBe(pullup);
      expect(res.pulldownPath).toBe(pulldown);
      expect(res.contention).toBe(false);
      expect(res.floating).toBe(false);
      expect(res.output).toBe(y);
    }
  });

  it('matches NOR2 (9 rows)', () => {
    for (const [a, b, pA, pB, nA, nB, pullup, pulldown, y] of NOR2_ROWS) {
      const res = evaluateCmosGate('NOR2', [a, b]);
      expect(res.gateType).toBe('NOR2');
      expect(res.inputs).toEqual([a, b]);
      expect(res.pmos).toEqual([
        { id: 'pA', inputIndex: 0, state: pA },
        { id: 'pB', inputIndex: 1, state: pB },
      ]);
      expect(res.nmos).toEqual([
        { id: 'nA', inputIndex: 0, state: nA },
        { id: 'nB', inputIndex: 1, state: nB },
      ]);
      expect(res.pullupPath).toBe(pullup);
      expect(res.pulldownPath).toBe(pulldown);
      expect(res.contention).toBe(false);
      expect(res.floating).toBe(false);
      expect(res.output).toBe(y);
    }
  });

  it('throws RangeError on wrong input arity or invalid bit values', () => {
    expect(() => evaluateCmosGate('NOT', [])).toThrow(RangeError);
    expect(() => evaluateCmosGate('NOT', [0, 1])).toThrow(RangeError);
    expect(() => evaluateCmosGate('NAND2', [0])).toThrow(RangeError);
    expect(() => evaluateCmosGate('NOR2', [0, 1, 0])).toThrow(RangeError);
    expect(() => evaluateCmosGate('NAND2', [0, 'Z' as unknown as Bit])).toThrow(
      RangeError,
    );
  });
});
