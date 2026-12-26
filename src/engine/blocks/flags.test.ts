import { describe, expect, it } from 'vitest';
import { fromMsbString } from '../core/format-bits';
import { evaluateFlagCV, evaluateFlagZN, packFlagReg, unpackFlagReg } from './flags';

describe('flags block', () => {
  it('computes C and V across all opcodes and guards unknown OP', () => {
    const a = fromMsbString('1011', 4);
    expect(evaluateFlagCV(fromMsbString('000', 3), 1, 0, a)).toEqual({
      cRaw: [0],
      vRaw: [1],
    });
    expect(evaluateFlagCV(fromMsbString('001', 3), 1, 1, a)).toEqual({
      cRaw: [1],
      vRaw: [0],
    });
    expect(evaluateFlagCV(fromMsbString('010', 3), 1, 1, a)).toEqual({
      cRaw: [0],
      vRaw: [0],
    });
    expect(evaluateFlagCV(fromMsbString('110', 3), 1, 0, a)).toEqual({
      cRaw: [1],
      vRaw: [0],
    });
    expect(evaluateFlagCV(fromMsbString('111', 3), 0, 1, a)).toEqual({
      cRaw: [1],
      vRaw: [0],
    });
    expect(evaluateFlagCV(fromMsbString('01X', 3), 1, 1, a)).toEqual({
      cRaw: ['X'],
      vRaw: ['X'],
    });
  });

  it('computes Z and N with proper 3-state handling', () => {
    expect(evaluateFlagZN(fromMsbString('000', 3), fromMsbString('0000', 4))).toEqual({
      zRaw: [1],
      nRaw: [0],
    });
    expect(evaluateFlagZN(fromMsbString('010', 3), fromMsbString('0X00', 4))).toEqual({
      zRaw: ['X'],
      nRaw: [0],
    });
    expect(evaluateFlagZN(fromMsbString('010', 3), fromMsbString('1X00', 4))).toEqual({
      zRaw: [0],
      nRaw: [1],
    });
    expect(evaluateFlagZN(fromMsbString('X00', 3), fromMsbString('0000', 4))).toEqual({
      zRaw: ['X'],
      nRaw: ['X'],
    });
  });

  it('packs and unpacks FLAG_REG strictly as [3]=Z, [2]=C, [1]=N, [0]=V', () => {
    const packed = packFlagReg(1, 0, 1, 0);
    expect(packed).toEqual([0, 1, 0, 1]);
    const unpacked = unpackFlagReg(packed);
    expect(unpacked.flags).toEqual([0, 1, 0, 1]);
    expect(unpacked.flagZ).toEqual([1]);
    expect(unpacked.flagC).toEqual([0]);
  });
});
