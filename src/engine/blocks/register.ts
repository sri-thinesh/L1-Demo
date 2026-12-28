import { assertBit, assertWidth, freezeVector, getBitAt } from '../core/logic3';
import type { Bit, BitVector, ClockEdge } from '../core/types';

/** Edge-triggered D flip-flop with active-HIGH async reset dominating clock. */
export function evaluateDff(d: Bit, prevQ: Bit, clockEdge: ClockEdge, rst: Bit): Bit {
  assertBit('d', d);
  assertBit('prevQ', prevQ);
  assertBit('rst', rst);
  if (rst === 1) return 0;
  if (rst === 'X') return 'X';
  if (clockEdge === 'rising') return d;
  return prevQ;
}

export function evaluateRegister(
  d: BitVector,
  prevQ: BitVector,
  clockEdge: ClockEdge,
  rst: Bit,
): BitVector {
  assertWidth('Q', prevQ, d.length);
  assertWidth('D', d, d.length);
  assertBit('rst', rst);
  const next: Bit[] = [];
  for (let i = 0; i < d.length; i += 1) {
    next.push(evaluateDff(getBitAt(d, i, 'D'), getBitAt(prevQ, i, 'Q'), clockEdge, rst));
  }
  return freezeVector(next);
}
