import { describe, expect, it } from 'vitest';
import { fromMsbString } from '../core/format-bits';
import { evaluateDff, evaluateRegister } from './register';

describe('D flip-flop and 4-bit register', () => {
  it('enforces async RST priority over CLK and handles RST=X', () => {
    expect(evaluateDff(1, 1, 'rising', 1)).toBe(0);
    expect(evaluateDff(1, 1, 'none', 1)).toBe(0);
    expect(evaluateDff(1, 0, 'rising', 'X')).toBe('X');
    expect(evaluateDff(1, 0, 'none', 'X')).toBe('X');
  });

  it('captures strictly on rising edge and holds on falling/none', () => {
    expect(evaluateDff(1, 'X', 'rising', 0)).toBe(1);
    expect(evaluateDff(0, 1, 'rising', 0)).toBe(0);
    expect(evaluateDff(1, 0, 'falling', 0)).toBe(0);
    expect(evaluateDff(1, 0, 'none', 0)).toBe(0);
    expect(evaluateDff(1, 'X', 'none', 0)).toBe('X');
  });

  it('evaluates full 4-bit register vector and rejects mismatched widths', () => {
    expect(
      evaluateRegister(fromMsbString('1010', 4), fromMsbString('XXXX', 4), 'rising', 0),
    ).toEqual(fromMsbString('1010', 4));
    expect(
      evaluateRegister(fromMsbString('1010', 4), fromMsbString('0111', 4), 'rising', 1),
    ).toEqual(fromMsbString('0000', 4));
    expect(() =>
      evaluateRegister(fromMsbString('101', 3), fromMsbString('0000', 4), 'rising', 0),
    ).toThrow(RangeError);
  });
});
