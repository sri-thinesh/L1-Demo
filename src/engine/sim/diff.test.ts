import { describe, expect, it } from 'vitest';
import { fromMsbString } from '../core/format-bits';
import { computeSettledDiff } from './diff';

describe('computeSettledDiff', () => {
  it('detects binary flips, X transitions, and added/removed keys', () => {
    const prev = {
      A: fromMsbString('0011', 4),
      B: fromMsbString('0100', 4),
      C: fromMsbString('X', 1),
    };
    const next = {
      A: fromMsbString('1111', 4),
      B: fromMsbString('0100', 4),
      C: fromMsbString('0', 1),
      D: fromMsbString('1', 1),
    };
    const diff = computeSettledDiff(prev, next);
    expect([...diff].sort()).toEqual(['A', 'C', 'D']);
  });

  it('returns empty set when snapshots match including X===X', () => {
    const snap = {
      A: fromMsbString('1X10', 4),
      R: fromMsbString('XXXX', 4),
    };
    expect(computeSettledDiff(snap, snap).size).toBe(0);
  });
});
