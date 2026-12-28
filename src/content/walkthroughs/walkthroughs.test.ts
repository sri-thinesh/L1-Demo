import { describe, expect, it } from 'vitest';
import {
  advanceStimulus,
  createInitialSnapshot,
  fromMsbString,
  getCircuitDef,
  getCircuitEngine,
  getWalkthroughDef,
  INITIAL_REGISTERS,
  listWalkthroughDefs,
  listWalkthroughsForCircuit,
  toBinaryString,
  WALKTHROUGHS,
} from '../registry';
import type { BitVector } from '../registry';

function parsePreset(
  preset: Readonly<Record<string, string>>,
  base: Readonly<Record<string, BitVector>>,
): Record<string, BitVector> {
  const next: Record<string, BitVector> = { ...base };
  for (const [netId, value] of Object.entries(preset)) {
    next[netId] = fromMsbString(value, value.length);
  }
  return next;
}

describe('walkthroughs WT-01..WT-06 simulation parity and registry lookups', () => {
  it('registers all 6 walkthroughs cleanly in registry.ts', () => {
    expect(listWalkthroughDefs()).toHaveLength(6);
    expect(listWalkthroughsForCircuit('alu-4bit-datapath')).toHaveLength(6);
    expect(listWalkthroughsForCircuit('nonexistent')).toEqual([]);
    expect(getCircuitDef('alu-4bit-datapath')?.id).toBe('alu-4bit-datapath');
    expect(getCircuitEngine('alu-4bit-datapath')?.id).toBe('alu-4bit-datapath');
    expect(getWalkthroughDef('wt-01')?.id).toBe('wt-01');
    expect(getWalkthroughDef('wt-99')).toBeUndefined();
  });

  it('produces exact expectedOutputs across every step of WT-01..WT-06', () => {
    const engine = getCircuitEngine('alu-4bit-datapath')!;
    const bannedPattern =
      /lorem ipsum|\btodo\b|\btbd\b|headline goes here|coming soon|\bplaceholder\b|breadboard/i;

    for (const wt of WALKTHROUGHS) {
      expect(wt.steps.length).toBeLessThanOrEqual(5);
      expect(bannedPattern.test(`${wt.title} ${wt.goal}`)).toBe(false);

      let snapshot = createInitialSnapshot(engine);
      let regs = INITIAL_REGISTERS;
      let inputs: Record<string, BitVector> = {
        A: fromMsbString('0011', 4),
        B: fromMsbString('0100', 4),
        OP: fromMsbString('000', 3),
        REG_MODE: fromMsbString('0', 1),
        CLK: fromMsbString('0', 1),
        RST: fromMsbString('0', 1),
      };

      if (wt.baselinePreset) {
        inputs = parsePreset(wt.baselinePreset, inputs);
        const baseRun = advanceStimulus(engine, snapshot, regs, inputs, 'none');
        snapshot = baseRun.snapshots[baseRun.maxTick]!;
        regs = baseRun.finalRegisters;
      }

      inputs = parsePreset(wt.preset, inputs);
      const initRun = advanceStimulus(engine, snapshot, regs, inputs, 'none');
      snapshot = initRun.snapshots[initRun.maxTick]!;
      regs = initRun.finalRegisters;

      for (const step of wt.steps) {
        expect(bannedPattern.test(`${step.title} ${step.body}`)).toBe(false);

        if (step.baselinePreset) {
          inputs = parsePreset(step.baselinePreset, inputs);
          const baseRun = advanceStimulus(engine, snapshot, regs, inputs, 'none');
          snapshot = baseRun.snapshots[baseRun.maxTick]!;
          regs = baseRun.finalRegisters;
        }

        if (step.preset) {
          inputs = parsePreset(step.preset, inputs);
          const combRun = advanceStimulus(engine, snapshot, regs, inputs, 'none');
          snapshot = combRun.snapshots[combRun.maxTick]!;
          regs = combRun.finalRegisters;
        }

        if (step.action === 'triggerClockRising') {
          const clkInputs = { ...inputs, CLK: fromMsbString('1', 1) };
          const clkRun = advanceStimulus(engine, snapshot, regs, clkInputs, 'rising');
          snapshot = clkRun.snapshots[clkRun.maxTick]!;
          regs = clkRun.finalRegisters;
          inputs = { ...clkInputs, CLK: fromMsbString('0', 1) };
          const fallRun = advanceStimulus(engine, snapshot, regs, inputs, 'falling');
          snapshot = fallRun.snapshots[fallRun.maxTick]!;
          regs = fallRun.finalRegisters;
        }

        for (const [netId, expectedMsb] of Object.entries(step.expectedOutputs ?? {})) {
          const actual = snapshot[netId];
          expect(actual, `${wt.id}/${step.id}/${netId}`).toBeDefined();
          expect(toBinaryString(actual!), `${wt.id}/${step.id}/${netId}`).toBe(
            expectedMsb,
          );
        }
      }
    }
  });
});
