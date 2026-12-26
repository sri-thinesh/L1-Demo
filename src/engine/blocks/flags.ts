import { assertWidth, freezeVector, getBitAt, hasUnknown } from '../core/logic3';
import type { Bit, BitVector } from '../core/types';
import { AND2, NOR2, NOT, XOR2 } from '../gates/primitives';

export interface FlagCVResult {
  readonly cRaw: BitVector;
  readonly vRaw: BitVector;
}

export interface FlagZNResult {
  readonly zRaw: BitVector;
  readonly nRaw: BitVector;
}

export interface UnpackedFlags {
  readonly flags: BitVector;
  readonly flagC: BitVector;
  readonly flagZ: BitVector;
}

/** Computes raw Carry (C) and Signed Overflow (V) with strict unknown-OP guard. */
export function evaluateFlagCV(
  op: BitVector,
  c3: Bit,
  c4: Bit,
  aBus: BitVector,
): FlagCVResult {
  assertWidth('OP', op, 3);
  assertWidth('A_BUS', aBus, 4);
  if (hasUnknown(op)) {
    return { cRaw: freezeVector(['X']), vRaw: freezeVector(['X']) };
  }
  const opCode =
    (getBitAt(op, 2, 'OP') === 1 ? 4 : 0) +
    (getBitAt(op, 1, 'OP') === 1 ? 2 : 0) +
    (getBitAt(op, 0, 'OP') === 1 ? 1 : 0);

  if (opCode === 0 || opCode === 1) {
    return {
      cRaw: freezeVector([c4]),
      vRaw: freezeVector([XOR2(c3, c4)]),
    };
  }
  if (opCode === 6) {
    return { cRaw: freezeVector([getBitAt(aBus, 3, 'A_BUS')]), vRaw: freezeVector([0]) };
  }
  if (opCode === 7) {
    return { cRaw: freezeVector([getBitAt(aBus, 0, 'A_BUS')]), vRaw: freezeVector([0]) };
  }
  return { cRaw: freezeVector([0]), vRaw: freezeVector([0]) };
}

/** Computes raw Zero (Z = AND2(NOR2(r0,r1), NOR2(r2,r3))) and Negative (N = r3). */
export function evaluateFlagZN(op: BitVector, aluOut: BitVector): FlagZNResult {
  assertWidth('OP', op, 3);
  assertWidth('ALU_OUT', aluOut, 4);
  if (hasUnknown(op)) {
    return { zRaw: freezeVector(['X']), nRaw: freezeVector(['X']) };
  }
  const r0 = getBitAt(aluOut, 0, 'ALU_OUT');
  const r1 = getBitAt(aluOut, 1, 'ALU_OUT');
  const r2 = getBitAt(aluOut, 2, 'ALU_OUT');
  const r3 = getBitAt(aluOut, 3, 'ALU_OUT');
  const z = AND2(NOR2(r0, r1), NOR2(r2, r3));
  return {
    zRaw: freezeVector([z]),
    nRaw: freezeVector([r3]),
  };
}

/** Packs [Z, C, N, V] into LSB-first BitVector where [3]=Z, [2]=C, [1]=N, [0]=V. */
export function packFlagReg(z: Bit, c: Bit, n: Bit, v: Bit): BitVector {
  return freezeVector([v, n, c, z]);
}

export function unpackFlagReg(flagReg: BitVector): UnpackedFlags {
  assertWidth('FLAG_REG', flagReg, 4);
  return {
    flags: freezeVector(flagReg),
    flagC: freezeVector([getBitAt(flagReg, 2, 'FLAG_REG')]),
    flagZ: freezeVector([getBitAt(flagReg, 3, 'FLAG_REG')]),
  };
}

export function evaluateNotBit(a: Bit): Bit {
  return NOT(a);
}
