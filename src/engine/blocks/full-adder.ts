import {
  assertWidth,
  freezeVector,
  getBitAt,
  hasUnknown,
  makeUnknownVector,
} from '../core/logic3';
import type { Bit, BitVector } from '../core/types';
import { AND2, OR2, XOR2 } from '../gates/primitives';

export interface FullAdderResult {
  readonly p: Bit;
  readonly sum: Bit;
  readonly cout: Bit;
}

export interface SubCtrlResult {
  readonly subEn: BitVector;
  readonly c0: BitVector;
  readonly bEff: BitVector;
}

export interface Adder4BitResult {
  readonly sum: BitVector;
  readonly c1: Bit;
  readonly c2: Bit;
  readonly c3: Bit;
  readonly c4: Bit;
}

/** Exact gate-level full adder locked by MD files/CIRCUITS.md section 4. */
export function evaluateFullAdder(a: Bit, b: Bit, cin: Bit): FullAdderResult {
  const p = XOR2(a, b);
  const sum = XOR2(p, cin);
  const cout = OR2(AND2(a, b), AND2(cin, p));
  return { p, sum, cout };
}

/** Computes SUB_EN, C0, and B_EFF = B XOR SUB_EN (strict 'X' guard on unknown OP). */
export function evaluateSubCtrl(op: BitVector, bBus: BitVector): SubCtrlResult {
  assertWidth('OP', op, 3);
  assertWidth('B_BUS', bBus, 4);
  if (hasUnknown(op)) {
    return {
      subEn: freezeVector(['X']),
      c0: freezeVector(['X']),
      bEff: makeUnknownVector(4),
    };
  }
  const subBit: Bit = op[2] === 0 && op[1] === 0 && op[0] === 1 ? 1 : 0;
  const bEff: Bit[] = [
    XOR2(getBitAt(bBus, 0, 'B_BUS'), subBit),
    XOR2(getBitAt(bBus, 1, 'B_BUS'), subBit),
    XOR2(getBitAt(bBus, 2, 'B_BUS'), subBit),
    XOR2(getBitAt(bBus, 3, 'B_BUS'), subBit),
  ];
  return {
    subEn: freezeVector([subBit]),
    c0: freezeVector([subBit]),
    bEff: freezeVector(bEff),
  };
}

/** 4-bit ripple-carry adder chaining FA0..FA3. */
export function evaluateAdder4Bit(
  aBus: BitVector,
  bEff: BitVector,
  c0: Bit,
): Adder4BitResult {
  assertWidth('A_BUS', aBus, 4);
  assertWidth('B_EFF', bEff, 4);
  const fa0 = evaluateFullAdder(
    getBitAt(aBus, 0, 'A_BUS'),
    getBitAt(bEff, 0, 'B_EFF'),
    c0,
  );
  const fa1 = evaluateFullAdder(
    getBitAt(aBus, 1, 'A_BUS'),
    getBitAt(bEff, 1, 'B_EFF'),
    fa0.cout,
  );
  const fa2 = evaluateFullAdder(
    getBitAt(aBus, 2, 'A_BUS'),
    getBitAt(bEff, 2, 'B_EFF'),
    fa1.cout,
  );
  const fa3 = evaluateFullAdder(
    getBitAt(aBus, 3, 'A_BUS'),
    getBitAt(bEff, 3, 'B_EFF'),
    fa2.cout,
  );
  return {
    sum: freezeVector([fa0.sum, fa1.sum, fa2.sum, fa3.sum]),
    c1: fa0.cout,
    c2: fa1.cout,
    c3: fa2.cout,
    c4: fa3.cout,
  };
}
