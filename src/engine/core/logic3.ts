import type { Bit, BitVector, ClockEdge } from './types';

function assertPositiveIntWidth(width: number): void {
  if (!Number.isInteger(width) || width < 1) {
    throw new RangeError(`Bit width must be a positive integer, got ${String(width)}.`);
  }
}

export function isBit(value: unknown): value is Bit {
  return value === 0 || value === 1 || value === 'X';
}

export function assertBit(name: string, value: unknown): asserts value is Bit {
  if (!isBit(value)) {
    throw new RangeError(
      `Invalid bit for '${name}': expected 0, 1, or 'X', got ${String(value)}.`,
    );
  }
}

export function hasUnknown(vector: BitVector): boolean {
  for (let i = 0; i < vector.length; i += 1) {
    if (vector[i] === 'X') return true;
  }
  return false;
}

export function vectorsEqual(a: BitVector, b: BitVector): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function cloneVector(vector: BitVector): BitVector {
  return Object.freeze([...vector]);
}

export function freezeVector(bits: readonly Bit[]): BitVector {
  for (let i = 0; i < bits.length; i += 1) {
    assertBit(`bit[${i}]`, bits[i]);
  }
  return Object.freeze([...bits]);
}

export function assertWidth(name: string, vector: BitVector, width: number): void {
  assertPositiveIntWidth(width);
  if (vector.length !== width) {
    throw new RangeError(`Net '${name}' expected width ${width}, got ${vector.length}.`);
  }
  for (let i = 0; i < vector.length; i += 1) {
    assertBit(`${name}[${i}]`, vector[i]);
  }
}

export function getBitAt(vector: BitVector, index: number, name = 'vector'): Bit {
  if (!Number.isInteger(index) || index < 0 || index >= vector.length) {
    throw new RangeError(
      `Bit index ${String(index)} out of bounds for '${name}' (width ${vector.length}).`,
    );
  }
  const bit = vector[index];
  assertBit(`${name}[${index}]`, bit);
  return bit;
}

export function makeUnknownVector(width: number): BitVector {
  assertPositiveIntWidth(width);
  return Object.freeze(Array.from({ length: width }, (): Bit => 'X'));
}

export function makeZeroVector(width: number): BitVector {
  assertPositiveIntWidth(width);
  return Object.freeze(Array.from({ length: width }, (): Bit => 0));
}

export function deriveClockEdge(prevClk: Bit, nextClk: Bit): ClockEdge {
  assertBit('prevClk', prevClk);
  assertBit('nextClk', nextClk);
  if (prevClk === 0 && nextClk === 1) return 'rising';
  if (prevClk === 1 && nextClk === 0) return 'falling';
  return 'none';
}
