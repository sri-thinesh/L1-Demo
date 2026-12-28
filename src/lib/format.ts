import { toBinaryString } from '../content/registry';
import type { Bit, BitVector, SimulationWarning } from '../content/registry';

const OP_LABELS: Readonly<Record<string, string>> = {
  '000': 'ADD',
  '001': 'SUB',
  '010': 'AND',
  '011': 'OR',
  '100': 'XOR',
  '101': 'NOT',
  '110': 'SHL',
  '111': 'SHR',
};

export function formatFrequency(hz: number): string {
  return `${hz} Hz`;
}

export function formatTickLabel(tick: number, maxTick: number): string {
  return `t = ${tick} / ${maxTick}`;
}

export function formatBitLabel(netId: string, bitIndex?: number): string {
  if (bitIndex === undefined) return netId;
  return `${netId}[${bitIndex}]`;
}

export function formatWarning(warning: SimulationWarning): string {
  if (warning === 'oscillation-cap-hit') {
    return 'Stopped at safety cap';
  }
  return 'Registers uninitialized (XXXX)';
}

export function formatFlagReason(
  flag: 'Z' | 'C' | 'N' | 'V',
  value: Bit,
  opBits: BitVector,
): string {
  const opStr = toBinaryString(opBits);
  const opName = OP_LABELS[opStr] ?? `OP ${opStr}`;
  if (value === 'X') {
    return `${flag} is unknown (X) because an upstream bit or ${opName} opcode is unknown.`;
  }
  if (flag === 'Z') {
    return value === 1
      ? 'Z = 1 because every result bit is 0.'
      : 'Z = 0 because at least one result bit is 1.';
  }
  if (flag === 'N') {
    return value === 1
      ? 'N = 1 because MSB (bit 3) is 1 (negative in two’s complement).'
      : 'N = 0 because MSB (bit 3) is 0 (non-negative in two’s complement).';
  }
  if (flag === 'C') {
    if (opStr === '000') {
      return value === 1
        ? 'C = 1: unsigned ADD carried out past bit 3.'
        : 'C = 0: no unsigned carry out.';
    }
    if (opStr === '001') {
      return value === 1
        ? 'C = 1: no borrow (A ≥ B unsigned).'
        : 'C = 0: borrow occurred (A < B unsigned).';
    }
    if (opStr === '110') {
      return `C = ${value}: shifted out from A[3] during SHL.`;
    }
    if (opStr === '111') {
      return `C = ${value}: shifted out from A[0] during SHR.`;
    }
    return `C = 0: ${opName} clears the carry flag.`;
  }
  if (opStr === '000' || opStr === '001') {
    return value === 1
      ? `V = 1: signed overflow in ${opName} (C3 XOR C4 = 1).`
      : `V = 0: result fits in signed 4-bit range (−8..+7).`;
  }
  return `V = 0: ${opName} clears the signed overflow flag.`;
}
