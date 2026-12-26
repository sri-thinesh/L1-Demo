import { assertWidth, freezeVector, getBitAt } from '../core/logic3';
import type { Bit, BitVector } from '../core/types';
import { AND2_VIA_NAND, NOT, OR2_VIA_NOR, XOR2_VIA_4NAND } from '../gates/primitives';
import { evaluateFlagCV, evaluateFlagZN } from './flags';
import { evaluateAdder4Bit, evaluateSubCtrl } from './full-adder';
import { mux8Bus } from './mux';

export interface LogicUnitResult {
  readonly and: BitVector;
  readonly or: BitVector;
  readonly xor: BitVector;
  readonly not: BitVector;
}

export interface ShifterResult {
  readonly shl: BitVector;
  readonly shr: BitVector;
}

export interface Alu4BitResult {
  readonly result: BitVector;
  readonly c3: Bit;
  readonly c4: Bit;
  readonly zRaw: Bit;
  readonly cRaw: Bit;
  readonly nRaw: Bit;
  readonly vRaw: Bit;
}

export function evaluateLogicUnit4Bit(aBus: BitVector, bBus: BitVector): LogicUnitResult {
  assertWidth('A_BUS', aBus, 4);
  assertWidth('B_BUS', bBus, 4);
  const andBits: Bit[] = [];
  const orBits: Bit[] = [];
  const xorBits: Bit[] = [];
  const notBits: Bit[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = getBitAt(aBus, i, 'A_BUS');
    const b = getBitAt(bBus, i, 'B_BUS');
    andBits.push(AND2_VIA_NAND(a, b));
    orBits.push(OR2_VIA_NOR(a, b));
    xorBits.push(XOR2_VIA_4NAND(a, b));
    notBits.push(NOT(a));
  }
  return {
    and: freezeVector(andBits),
    or: freezeVector(orBits),
    xor: freezeVector(xorBits),
    not: freezeVector(notBits),
  };
}

/** Logical 1-bit shifts on LSB-first vectors (fill vacated bit with 0). */
export function evaluateShifter4Bit(aBus: BitVector): ShifterResult {
  assertWidth('A_BUS', aBus, 4);
  const a0 = getBitAt(aBus, 0, 'A_BUS');
  const a1 = getBitAt(aBus, 1, 'A_BUS');
  const a2 = getBitAt(aBus, 2, 'A_BUS');
  const a3 = getBitAt(aBus, 3, 'A_BUS');
  return {
    shl: freezeVector([0, a0, a1, a2]),
    shr: freezeVector([a1, a2, a3, 0]),
  };
}

/** Reusable 4-bit ALU core (shared directly with Release 2 Harvard CPU). */
export function evaluateAlu4Bit(
  aBus: BitVector,
  bBus: BitVector,
  op: BitVector,
): Alu4BitResult {
  assertWidth('A_BUS', aBus, 4);
  assertWidth('B_BUS', bBus, 4);
  assertWidth('OP', op, 3);

  const sub = evaluateSubCtrl(op, bBus);
  const add = evaluateAdder4Bit(aBus, sub.bEff, getBitAt(sub.c0, 0, 'C0'));
  const logic = evaluateLogicUnit4Bit(aBus, bBus);
  const shift = evaluateShifter4Bit(aBus);

  const result = mux8Bus(
    [add.sum, add.sum, logic.and, logic.or, logic.xor, logic.not, shift.shl, shift.shr],
    op,
  );
  const cv = evaluateFlagCV(op, add.c3, add.c4, aBus);
  const zn = evaluateFlagZN(op, result);

  return {
    result,
    c3: add.c3,
    c4: add.c4,
    zRaw: getBitAt(zn.zRaw, 0, 'FLAG_Z_RAW'),
    cRaw: getBitAt(cv.cRaw, 0, 'FLAG_C_RAW'),
    nRaw: getBitAt(zn.nRaw, 0, 'FLAG_N_RAW'),
    vRaw: getBitAt(cv.vRaw, 0, 'FLAG_V_RAW'),
  };
}
