import { describe, expect, it } from 'vitest';
import { fromMsbString } from '../core/format-bits';
import type { BitVector } from '../core/types';
import { alu4BitDatapathEngine, INITIAL_REGISTERS } from '../circuits/alu-4bit-datapath';
import { advanceStimulus, createInitialSnapshot } from './runner';

function defaultInputs() {
  return {
    A: fromMsbString('0011', 4),
    B: fromMsbString('0100', 4),
    OP: fromMsbString('000', 3),
    REG_MODE: fromMsbString('0', 1),
    CLK: fromMsbString('0', 1),
    RST: fromMsbString('0', 1),
  };
}

describe('advanceStimulus boundary validation and determinism', () => {
  it('throws RangeError on missing input net or mismatched width', () => {
    const init = createInitialSnapshot(alu4BitDatapathEngine);
    const badMissing: Record<string, BitVector> = { ...defaultInputs() };
    delete badMissing['A'];
    expect(() =>
      advanceStimulus(alu4BitDatapathEngine, init, INITIAL_REGISTERS, badMissing, 'none'),
    ).toThrow(RangeError);

    expect(() =>
      advanceStimulus(
        alu4BitDatapathEngine,
        init,
        INITIAL_REGISTERS,
        { ...defaultInputs(), A: fromMsbString('01', 2) },
        'none',
      ),
    ).toThrow(RangeError);

    const badReg = { ...INITIAL_REGISTERS, A_REG: fromMsbString('01', 2) };
    expect(() =>
      advanceStimulus(alu4BitDatapathEngine, init, badReg, defaultInputs(), 'none'),
    ).toThrow(RangeError);
  });

  it('is strictly deterministic on identical arguments', () => {
    const init = createInitialSnapshot(alu4BitDatapathEngine);
    const next = {
      ...defaultInputs(),
      A: fromMsbString('1111', 4),
      B: fromMsbString('0001', 4),
    };
    const r1 = advanceStimulus(
      alu4BitDatapathEngine,
      init,
      INITIAL_REGISTERS,
      next,
      'none',
    );
    const r2 = advanceStimulus(
      alu4BitDatapathEngine,
      init,
      INITIAL_REGISTERS,
      next,
      'none',
    );
    expect(r1).toEqual(r2);
  });
});
