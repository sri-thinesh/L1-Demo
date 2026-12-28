import { describe, expect, it } from 'vitest';
import { alu4BitDatapathDef } from '../engine/circuits/alu-4bit-datapath';
import { DEVICES } from './devices';
import { WALKTHROUGHS } from './registry';
import {
  DeviceDefSchema,
  validateCircuitGraph,
  validateDeviceCatalog,
  validateWalkthroughGraph,
} from './schema';

function cloneCircuit() {
  return JSON.parse(JSON.stringify(alu4BitDatapathDef)) as Omit<
    typeof alu4BitDatapathDef,
    'slots' | 'nodes' | 'presets'
  > & {
    slots: {
      id: string;
      direction: 'input' | 'output';
      width: number;
      netId: string;
      defaultDevice: string;
      allowedDevices: string[];
    }[];
    nodes: {
      id: string;
      kind: string;
      label: string;
      delayTicks: number;
      inputs: string[];
      outputs: string[];
      causalInputs?: string[];
      subCircuitId?: string;
    }[];
    presets: { id: string; label: string; inputs: Record<string, string> }[];
  };
}

function cloneWt01() {
  return JSON.parse(JSON.stringify(WALKTHROUGHS[0])) as {
    id: string;
    circuitId: string;
    title: string;
    goal: string;
    preset: Record<string, string>;
    steps: {
      id: string;
      title: string;
      body: string;
      view: 'system' | 'schematic' | 'xray';
      zoomPath: string[];
      preset?: Record<string, string>;
      pinnedProbes?: string[];
      selectedCausalNet?: string | null;
    }[];
  };
}

describe('content schema and graph validation', () => {
  it('validates real devices, starter circuit, and all 6 walkthroughs cleanly', () => {
    expect(validateDeviceCatalog(DEVICES)).toEqual([]);
    expect(validateCircuitGraph(alu4BitDatapathDef, DEVICES)).toEqual([]);
    for (const wt of WALKTHROUGHS) {
      expect(validateWalkthroughGraph(wt, [alu4BitDatapathDef], DEVICES)).toEqual([]);
    }
  });

  it('rejects bad device ID, wrong direction, and dip-bank-4 on a 3-bit slot', () => {
    const badDevice = cloneCircuit();
    badDevice.slots[0]!.defaultDevice = 'does-not-exist';
    expect(
      validateCircuitGraph(badDevice, DEVICES).some((e) => e.includes('does-not-exist')),
    ).toBe(true);

    const wrongDir = cloneCircuit();
    wrongDir.slots[0]!.allowedDevices.push('led-discrete');
    expect(
      validateCircuitGraph(wrongDir, DEVICES).some((e) =>
        e.includes("direction 'output'"),
      ),
    ).toBe(true);

    const wrongWidth = cloneCircuit();
    const opSlot = wrongWidth.slots.find((s) => s.id === 'in-op')!;
    opSlot.allowedDevices.push('dip-bank-4');
    expect(
      validateCircuitGraph(wrongWidth, DEVICES).some((e) =>
        e.includes("device 'dip-bank-4' supports widths 4..4"),
      ),
    ).toBe(true);

    expect(
      DeviceDefSchema.safeParse({
        id: 'bad-width',
        name: 'Bad',
        direction: 'input',
        minWidth: 4,
        maxWidth: 2,
        supportsUnknown: false,
        summary: 'Invalid width range.',
      }).success,
    ).toBe(false);
  });

  it('rejects unknown net IDs and mismatched preset widths', () => {
    const badNet = cloneCircuit();
    badNet.nodes[0]!.inputs.push('NON_EXISTENT_NET');
    expect(
      validateCircuitGraph(badNet, DEVICES).some((e) =>
        e.includes("unknown net 'NON_EXISTENT_NET'"),
      ),
    ).toBe(true);

    const badPreset = cloneCircuit();
    badPreset.presets[0]!.inputs['A'] = '01';
    expect(
      validateCircuitGraph(badPreset, DEVICES).some((e) =>
        e.includes('length 2, expected 4'),
      ),
    ).toBe(true);
  });

  it('rejects bad walkthrough zoom target, >5 steps, >4 probes, and out-of-range bit', () => {
    const badZoom = cloneWt01();
    badZoom.steps[1]!.zoomPath = ['missing-subcircuit'];
    expect(
      validateWalkthroughGraph(badZoom, [alu4BitDatapathDef], DEVICES).some((e) =>
        e.includes("unknown schematic zoom target 'missing-subcircuit'"),
      ),
    ).toBe(true);

    const badSysZoom = cloneWt01();
    badSysZoom.steps[0]!.zoomPath = ['adder-4bit'];
    expect(
      validateWalkthroughGraph(badSysZoom, [alu4BitDatapathDef], DEVICES).some((e) =>
        e.includes("view 'system' must have empty zoomPath"),
      ),
    ).toBe(true);

    const badXray = cloneWt01();
    badXray.steps[0]!.view = 'xray';
    badXray.steps[0]!.zoomPath = ['XOR2'];
    expect(
      validateWalkthroughGraph(badXray, [alu4BitDatapathDef], DEVICES).some((e) =>
        e.includes("invalid xray gate 'XOR2'"),
      ),
    ).toBe(true);

    const tooManySteps = cloneWt01();
    while (tooManySteps.steps.length < 6) {
      tooManySteps.steps.push({
        id: `step-${tooManySteps.steps.length + 1}`,
        title: 'Extra',
        body: 'Should fail cap.',
        view: 'system',
        zoomPath: [],
      });
    }
    expect(
      validateWalkthroughGraph(tooManySteps, [alu4BitDatapathDef], DEVICES).length,
    ).toBeGreaterThan(0);

    const tooManyProbes = cloneWt01();
    tooManyProbes.steps[0]!.pinnedProbes = ['A', 'B', 'C1', 'C2', 'C3'];
    expect(
      validateWalkthroughGraph(tooManyProbes, [alu4BitDatapathDef], DEVICES).length,
    ).toBeGreaterThan(0);

    const badBit = cloneWt01();
    badBit.steps[0]!.selectedCausalNet = 'ALU_OUT:4';
    expect(
      validateWalkthroughGraph(badBit, [alu4BitDatapathDef], DEVICES).some((e) =>
        e.includes('out of range 0..3'),
      ),
    ).toBe(true);
  });
});
