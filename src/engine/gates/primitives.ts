import { assertBit } from '../core/logic3';
import type { Bit } from '../core/types';

export function NOT(a: Bit): Bit {
  assertBit('NOT.a', a);
  if (a === 'X') return 'X';
  return a === 0 ? 1 : 0;
}

export function AND2(a: Bit, b: Bit): Bit {
  assertBit('AND2.a', a);
  assertBit('AND2.b', b);
  if (a === 0 || b === 0) return 0;
  if (a === 1 && b === 1) return 1;
  return 'X';
}

export function OR2(a: Bit, b: Bit): Bit {
  assertBit('OR2.a', a);
  assertBit('OR2.b', b);
  if (a === 1 || b === 1) return 1;
  if (a === 0 && b === 0) return 0;
  return 'X';
}

export function NAND2(a: Bit, b: Bit): Bit {
  assertBit('NAND2.a', a);
  assertBit('NAND2.b', b);
  return NOT(AND2(a, b));
}

export function NOR2(a: Bit, b: Bit): Bit {
  assertBit('NOR2.a', a);
  assertBit('NOR2.b', b);
  return NOT(OR2(a, b));
}

export function XOR2(a: Bit, b: Bit): Bit {
  assertBit('XOR2.a', a);
  assertBit('XOR2.b', b);
  if (a === 'X' || b === 'X') return 'X';
  return a === b ? 0 : 1;
}

export function AND2_VIA_NAND(a: Bit, b: Bit): Bit {
  return NOT(NAND2(a, b));
}

export function OR2_VIA_NOR(a: Bit, b: Bit): Bit {
  return NOT(NOR2(a, b));
}

/** Universal 4-NAND2 decomposition (matches Kleene 3-state XOR2 on all 9 input pairs). */
export function XOR2_VIA_4NAND(a: Bit, b: Bit): Bit {
  const n1 = NAND2(a, b);
  const n2 = NAND2(a, n1);
  const n3 = NAND2(b, n1);
  return NAND2(n2, n3);
}
