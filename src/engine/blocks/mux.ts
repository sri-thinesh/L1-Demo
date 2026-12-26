import {
  assertWidth,
  freezeVector,
  getBitAt,
  hasUnknown,
  makeUnknownVector,
} from '../core/logic3';
import type { Bit, BitVector } from '../core/types';
import { NAND2, NOT } from '../gates/primitives';

export type Mux8Bits = readonly [Bit, Bit, Bit, Bit, Bit, Bit, Bit, Bit];
export type Mux8Buses = readonly [
  BitVector,
  BitVector,
  BitVector,
  BitVector,
  BitVector,
  BitVector,
  BitVector,
  BitVector,
];

/** Universal 4-gate 2:1 mux built from NOT + 3x NAND2. */
export function mux2(a: Bit, b: Bit, sel: Bit): Bit {
  const selN = NOT(sel);
  const na = NAND2(a, selN);
  const nb = NAND2(b, sel);
  return NAND2(na, nb);
}

/** 3-stage 8:1 scalar mux tree using mux2. */
export function mux8(channels: Mux8Bits, sel: BitVector): Bit {
  assertWidth('SEL', sel, 3);
  const s0 = getBitAt(sel, 0, 'SEL');
  const s1 = getBitAt(sel, 1, 'SEL');
  const s2 = getBitAt(sel, 2, 'SEL');

  const m10 = mux2(channels[0], channels[1], s0);
  const m11 = mux2(channels[2], channels[3], s0);
  const m12 = mux2(channels[4], channels[5], s0);
  const m13 = mux2(channels[6], channels[7], s0);

  const m20 = mux2(m10, m11, s1);
  const m21 = mux2(m12, m13, s1);
  return mux2(m20, m21, s2);
}

/** Strict 8:1 bus mux: any 'X' bit in sel returns all-'X' per CIRCUITS.md section 3. */
export function mux8Bus(channels: Mux8Buses, sel: BitVector): BitVector {
  assertWidth('SEL', sel, 3);
  const width = channels[0].length;
  for (let c = 0; c < channels.length; c += 1) {
    const bus = channels[c];
    if (bus === undefined) {
      throw new RangeError(`Missing mux channel ${c}.`);
    }
    assertWidth(`CH${c}`, bus, width);
  }
  if (hasUnknown(sel)) {
    return makeUnknownVector(width);
  }
  const out: Bit[] = [];
  for (let i = 0; i < width; i += 1) {
    const slice: Mux8Bits = [
      getBitAt(channels[0], i, 'CH0'),
      getBitAt(channels[1], i, 'CH1'),
      getBitAt(channels[2], i, 'CH2'),
      getBitAt(channels[3], i, 'CH3'),
      getBitAt(channels[4], i, 'CH4'),
      getBitAt(channels[5], i, 'CH5'),
      getBitAt(channels[6], i, 'CH6'),
      getBitAt(channels[7], i, 'CH7'),
    ];
    out.push(mux8(slice, sel));
  }
  return freezeVector(out);
}
