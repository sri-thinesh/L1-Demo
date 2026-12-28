import { describe, expect, it } from 'vitest';
import { fromMsbString, toBinaryString } from '../core/format-bits';
import { isBit } from '../core/logic3';
import { computeSettledDiff } from '../sim/diff';
import { advanceStimulus, createInitialSnapshot } from '../sim/runner';
import {
  alu4BitDatapathDef,
  alu4BitDatapathEngine,
  INITIAL_REGISTERS,
} from './alu-4bit-datapath';
import { getCircuitDef, getCircuitEngine, listCircuitDefs } from './index';

function inputs(a: string, b: string, op: string, mode = '0', clk = '0', rst = '0') {
  return {
    A: fromMsbString(a, 4),
    B: fromMsbString(b, 4),
    OP: fromMsbString(op, 3),
    REG_MODE: fromMsbString(mode, 1),
    CLK: fromMsbString(clk, 1),
    RST: fromMsbString(rst, 1),
  };
}

// All 15 golden vectors from MD files/CIRCUITS.md section 6
const GOLDENS: readonly (readonly [string, string, string, string, string])[] = [
  ['0011', '0100', '000', '0111', '0000'],
  ['1111', '0001', '000', '0000', '1100'],
  ['0111', '0001', '000', '1000', '0011'],
  ['0111', '0011', '001', '0100', '0100'],
  ['1001', '0100', '001', '0101', '0101'],
  ['0011', '0101', '001', '1110', '0010'],
  ['0110', '0110', '001', '0000', '1100'],
  ['1100', '1010', '010', '1000', '0010'],
  ['1100', '1010', '011', '1110', '0010'],
  ['1100', '1010', '100', '0110', '0000'],
  ['1010', '0000', '101', '0101', '0000'],
  ['1011', '0000', '110', '0110', '0100'],
  ['1011', '0000', '111', '0101', '0100'],
  ['1X10', '0101', '010', '0X00', 'X000'],
  ['1X10', '0001', '010', '0000', '1000'],
];

describe('alu-4bit-datapath end-to-end simulation', () => {
  it('registers cleanly in circuits/index.ts and is JSON-serializable', () => {
    expect(getCircuitDef('alu-4bit-datapath')).toBe(alu4BitDatapathDef);
    expect(getCircuitEngine('alu-4bit-datapath')).toBe(alu4BitDatapathEngine);
    expect(listCircuitDefs()).toHaveLength(1);
    expect(() => JSON.stringify(alu4BitDatapathDef)).not.toThrow();
    expect(alu4BitDatapathDef.nets).toHaveLength(38);
    expect(alu4BitDatapathDef.nodes).toHaveLength(18);
    expect(alu4BitDatapathDef.subCircuits).toHaveLength(5);
  });

  it('matches exact Trace 1: 1111 + 0001 ripple timeline (t=0,2,4,6,8,10,12)', () => {
    const init = createInitialSnapshot(alu4BitDatapathEngine);
    const run = advanceStimulus(
      alu4BitDatapathEngine,
      init,
      INITIAL_REGISTERS,
      inputs('1111', '0001', '000'),
      'none',
    );
    expect(run.settled).toBe(true);
    expect(run.maxTick).toBe(12);
    expect(run.snapshots).toHaveLength(13);
    expect(run.warnings).toEqual(['uninitialized-register']);

    const s = run.snapshots;
    expect(toBinaryString(s[0]!['A_BUS']!)).toBe('1111');
    expect(toBinaryString(s[0]!['B_BUS']!)).toBe('0001');
    expect(toBinaryString(s[0]!['ADD_SUM']!)).toBe('0111');
    expect(toBinaryString(s[0]!['ALU_OUT']!)).toBe('0111');

    expect(toBinaryString(s[2]!['C1']!)).toBe('1');
    expect(toBinaryString(s[2]!['S3']!)).toBe('1'); // transient glitch
    expect(toBinaryString(s[4]!['C2']!)).toBe('1');
    expect(toBinaryString(s[6]!['C3']!)).toBe('1');
    expect(toBinaryString(s[8]!['C4']!)).toBe('1');
    expect(toBinaryString(s[8]!['S3']!)).toBe('0');
    expect(toBinaryString(s[8]!['ADD_SUM']!)).toBe('0000');
    expect(toBinaryString(s[8]!['FLAG_V_RAW']!)).toBe('1'); // transient glitch
    expect(toBinaryString(s[10]!['ALU_OUT']!)).toBe('0000');
    expect(toBinaryString(s[10]!['FLAG_C_RAW']!)).toBe('1');
    expect(toBinaryString(s[10]!['FLAG_V_RAW']!)).toBe('0');
    expect(toBinaryString(s[12]!['FLAG_Z_RAW']!)).toBe('1');
    expect(toBinaryString(s[12]!['FLAG_N_RAW']!)).toBe('0');

    // Transient glitches that settle back are absent from diff
    const diff = computeSettledDiff(init, s[12]!);
    expect(diff.has('S3')).toBe(false);
    expect(diff.has('FLAG_V_RAW')).toBe(false);
    expect(diff.has('ALU_OUT')).toBe(true);

    // Rising CLK latches RES_REG=0000 and FLAG_REG=1100 at t=1
    const latched = advanceStimulus(
      alu4BitDatapathEngine,
      s[12]!,
      run.finalRegisters,
      inputs('1111', '0001', '000', '0', '1', '0'),
      'rising',
    );
    expect(latched.maxTick).toBe(1);
    expect(latched.warnings).toEqual([]);
    expect(toBinaryString(latched.finalRegisters.RES_REG)).toBe('0000');
    expect(toBinaryString(latched.finalRegisters.FLAG_REG)).toBe('1100');
    expect(toBinaryString(latched.snapshots[1]!['FLAGS']!)).toBe('1100');
    expect(toBinaryString(latched.snapshots[1]!['FLAG_C']!)).toBe('1');
    expect(toBinaryString(latched.snapshots[1]!['FLAG_Z']!)).toBe('1');
  });

  it('matches exact Trace 2: REG_MODE=1 synchronous 1-clock pipeline (t=0..13)', () => {
    const startRegs: RegisterStateLike = {
      A_REG: fromMsbString('0011', 4),
      B_REG: fromMsbString('0100', 4),
      RES_REG: fromMsbString('0000', 4),
      FLAG_REG: fromMsbString('0000', 4),
    };
    const init = createInitialSnapshot(alu4BitDatapathEngine);
    const baseline = advanceStimulus(
      alu4BitDatapathEngine,
      init,
      startRegs,
      inputs('0011', '0100', '000', '1', '0', '0'),
      'none',
    );
    // Dial new inputs without clocking -> only A and B change
    const dialed = advanceStimulus(
      alu4BitDatapathEngine,
      baseline.snapshots[baseline.maxTick]!,
      startRegs,
      inputs('1111', '0001', '000', '1', '0', '0'),
      'none',
    );
    expect(
      [
        ...computeSettledDiff(
          baseline.snapshots[baseline.maxTick]!,
          dialed.snapshots[dialed.maxTick]!,
        ),
      ].sort(),
    ).toEqual(['A', 'B']);

    // Rising edge captures A_REG=1111, B_REG=0001, RES_REG=0111 (pre-edge 3+4) at t=1,
    // then ALU settles at t=11 and FLAG_Z_RAW=1 at t=13.
    const step1 = advanceStimulus(
      alu4BitDatapathEngine,
      dialed.snapshots[dialed.maxTick]!,
      dialed.finalRegisters,
      inputs('1111', '0001', '000', '1', '1', '0'),
      'rising',
    );
    expect(step1.settled).toBe(true);
    expect(step1.maxTick).toBe(13);
    expect(step1.snapshots).toHaveLength(14);
    expect(step1.warnings).toEqual([]);
    expect(toBinaryString(step1.snapshots[0]!['RES_REG']!)).toBe('0000');
    expect(toBinaryString(step1.snapshots[1]!['RES_REG']!)).toBe('0111');
    expect(toBinaryString(step1.snapshots[1]!['A_BUS']!)).toBe('1111');
    expect(toBinaryString(step1.snapshots[1]!['B_BUS']!)).toBe('0001');
    expect(toBinaryString(step1.snapshots[9]!['ADD_SUM']!)).toBe('0000');
    expect(toBinaryString(step1.snapshots[11]!['ALU_OUT']!)).toBe('0000');
    expect(toBinaryString(step1.snapshots[13]!['FLAG_Z_RAW']!)).toBe('1');

    // Cycle 2 rising edge captures 0000 and 1100
    const step2 = advanceStimulus(
      alu4BitDatapathEngine,
      step1.snapshots[step1.maxTick]!,
      step1.finalRegisters,
      inputs('1111', '0001', '000', '1', '1', '0'),
      'rising',
    );
    expect(toBinaryString(step2.finalRegisters.RES_REG)).toBe('0000');
    expect(toBinaryString(step2.finalRegisters.FLAG_REG)).toBe('1100');
  });

  it('enforces async RST=1 dominating rising CLK and RST=X -> XXXX', () => {
    const init = createInitialSnapshot(alu4BitDatapathEngine);
    const resetRun = advanceStimulus(
      alu4BitDatapathEngine,
      init,
      INITIAL_REGISTERS,
      inputs('1111', '1111', '000', '0', '1', '1'),
      'rising',
    );
    expect(resetRun.warnings).toEqual([]);
    expect(toBinaryString(resetRun.finalRegisters.A_REG)).toBe('0000');
    expect(toBinaryString(resetRun.finalRegisters.B_REG)).toBe('0000');
    expect(toBinaryString(resetRun.finalRegisters.RES_REG)).toBe('0000');
    expect(toBinaryString(resetRun.finalRegisters.FLAG_REG)).toBe('0000');

    const unkReset = advanceStimulus(
      alu4BitDatapathEngine,
      resetRun.snapshots[resetRun.maxTick]!,
      resetRun.finalRegisters,
      inputs('1111', '1111', '000', '0', '0', 'X'),
      'none',
    );
    expect(toBinaryString(unkReset.finalRegisters.RES_REG)).toBe('XXXX');
    expect(unkReset.warnings).toEqual(['uninitialized-register']);
  });

  it('passes all 15 golden vectors through full advanceStimulus with valid bits only', () => {
    const init = createInitialSnapshot(alu4BitDatapathEngine);
    for (const [a, b, op, expOut, expZcnv] of GOLDENS) {
      const run = advanceStimulus(
        alu4BitDatapathEngine,
        init,
        INITIAL_REGISTERS,
        inputs(a, b, op),
        'none',
      );
      expect(run.settled).toBe(true);
      const settled = run.snapshots[run.maxTick]!;
      expect(toBinaryString(settled['ALU_OUT']!)).toBe(expOut);
      const zcnv =
        `${settled['FLAG_Z_RAW']![0]}` +
        `${settled['FLAG_C_RAW']![0]}` +
        `${settled['FLAG_N_RAW']![0]}` +
        `${settled['FLAG_V_RAW']![0]}`;
      expect(zcnv).toBe(expZcnv);

      for (const snap of run.snapshots) {
        for (const vec of Object.values(snap)) {
          for (const bit of vec) {
            expect(isBit(bit)).toBe(true);
          }
        }
      }
    }
  });
});

type RegisterStateLike = typeof INITIAL_REGISTERS;
