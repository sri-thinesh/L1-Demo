import { describe, expect, it } from 'vitest';
import { cloneVector, freezeVector } from '../core/logic3';
import type { CircuitEngineDef, CircuitLayout } from '../core/types';
import { NOT } from '../gates/primitives';
import {
  MAX_TICKS_PER_STEP,
  MAX_ZERO_DELAY_ITERATIONS,
  runEventScheduler,
} from './scheduler';

const EMPTY_LAYOUT: CircuitLayout = {
  viewBox: { w: 100, h: 100 },
  nodes: {},
  slots: {},
  wires: [],
};

function makeLoopCircuit(delayTicks: number): CircuitEngineDef {
  return {
    id: `loop-${delayTicks}`,
    name: 'Loop',
    tagline: 'Synthetic oscillator test circuit',
    level: 'starter',
    bitWidth: 1,
    learningGoals: ['Test safety cap'],
    registerIds: [],
    defaultTimingChannels: ['N'],
    nets: [
      { id: 'TRIG', label: 'TRIG', width: 1, initialState: [0], role: 'input' },
      { id: 'N', label: 'N', width: 1, initialState: [0], role: 'internal' },
    ],
    nodes: [
      {
        id: 'inv',
        kind: 'gate',
        label: 'INV',
        delayTicks,
        inputs: ['TRIG', 'N'],
        outputs: ['N'],
      },
    ],
    slots: [],
    subCircuits: [],
    layouts: { system: EMPTY_LAYOUT, schematic: EMPTY_LAYOUT },
    presets: [],
    evaluators: {
      inv: ({ snapshot }) => ({
        N: freezeVector([NOT(snapshot['N']?.[0] ?? 0)]),
      }),
    },
  };
}

describe('event scheduler oscillation safety', () => {
  it('caps delayTicks=1 ring oscillator cleanly at MAX_TICKS_PER_STEP', () => {
    const circuit = makeLoopCircuit(1);
    const run = runEventScheduler(
      circuit,
      { TRIG: cloneVector([0]), N: cloneVector([0]) },
      {},
      { TRIG: cloneVector([1]) },
      'none',
    );
    expect(run.settled).toBe(false);
    expect(run.maxTick).toBe(MAX_TICKS_PER_STEP);
    expect(run.snapshots.length).toBe(MAX_TICKS_PER_STEP + 1);
    expect(run.warnings).toContain('oscillation-cap-hit');
  });

  it('caps delayTicks=2 ring oscillator cleanly at MAX_TICKS_PER_STEP', () => {
    const circuit = makeLoopCircuit(2);
    const run = runEventScheduler(
      circuit,
      { TRIG: cloneVector([0]), N: cloneVector([0]) },
      {},
      { TRIG: cloneVector([1]) },
      'none',
    );
    expect(run.settled).toBe(false);
    expect(run.maxTick).toBe(MAX_TICKS_PER_STEP);
    expect(run.warnings).toContain('oscillation-cap-hit');
  });

  it('caps zero-delay combinational loop via MAX_ZERO_DELAY_ITERATIONS', () => {
    const circuit = makeLoopCircuit(0);
    const run = runEventScheduler(
      circuit,
      { TRIG: cloneVector([0]), N: cloneVector([0]) },
      {},
      { TRIG: cloneVector([1]) },
      'none',
    );
    expect(MAX_ZERO_DELAY_ITERATIONS).toBe(64);
    expect(run.settled).toBe(false);
    expect(run.maxTick).toBe(0);
    expect(run.warnings).toContain('oscillation-cap-hit');
  });

  it('trims trailing quiet ticks when no events change', () => {
    const circuit = makeLoopCircuit(2);
    const run = runEventScheduler(
      circuit,
      { TRIG: cloneVector([0]), N: cloneVector([0]) },
      {},
      { TRIG: cloneVector([0]) },
      'none',
    );
    expect(run.settled).toBe(true);
    expect(run.maxTick).toBe(0);
    expect(run.snapshots.length).toBe(1);
    expect(run.events).toEqual([]);
  });
});
