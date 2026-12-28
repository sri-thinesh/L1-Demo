import { beforeEach, describe, expect, it } from 'vitest';
import { fromMsbString, toBinaryString } from '../content/registry';
import { MAX_TIMING_HISTORY, useWorkspaceStore } from './workspace-store';

describe('workspace-store frozen contract & behaviors', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetWorkspace();
  });

  it('starts muted, collapsed, in system view, with uninitialized registers', () => {
    const s = useWorkspaceStore.getState();
    expect(s.circuitId).toBe('alu-4bit-datapath');
    expect(s.viewMode).toBe('system');
    expect(s.zoomPath).toEqual([]);
    expect(s.xrayGate).toBe('NOT');
    expect(s.openDrawer).toBeNull();
    expect(s.presentMode).toBe(false);
    expect(s.muted).toBe(true);
    expect(s.diffEnabled).toBe(false);
    expect(toBinaryString(s.registerState.RES_REG)).toBe('XXXX');
  });

  it('hydrates with URL -> localStorage -> defaults and rejects ?view=breadboard', () => {
    const s = useWorkspaceStore.getState();
    s.hydrateCircuit('alu-4bit-datapath', '?view=breadboard&a=1001', null);
    const next = useWorkspaceStore.getState();
    expect(next.viewMode).toBe('system');
    expect(next.urlResetNotice).toBe(true);
    expect(toBinaryString(next.inputValues['A']!)).toBe('1001');
    expect(next.muted).toBe(true);

    next.dismissUrlResetNotice();
    expect(useWorkspaceStore.getState().urlResetNotice).toBe(false);
  });

  it('normalizes X bits to 0 when swapping from const-rail to binary-only input device', () => {
    const s = useWorkspaceStore.getState();
    s.setSlotDevice('in-a', 'const-rail');
    s.setInputVector('A', fromMsbString('1X1X', 4));
    expect(toBinaryString(useWorkspaceStore.getState().inputValues['A']!)).toBe('1X1X');

    s.setSlotDevice('in-a', 'dip-bank-4');
    expect(useWorkspaceStore.getState().slotDevices['in-a']).toBe('dip-bank-4');
    expect(toBinaryString(useWorkspaceStore.getState().inputValues['A']!)).toBe('1010');
  });

  it('enforces hard caps: 4 pinned probes, 8 timing channels, 64 history entries', () => {
    const s = useWorkspaceStore.getState();
    expect(s.pinProbe('C1')).toBe(true);
    expect(s.pinProbe('C2')).toBe(true);
    expect(s.pinProbe('C3')).toBe(true);
    expect(s.pinProbe('C4')).toBe(true);
    expect(s.pinProbe('A')).toBe(false);
    expect(useWorkspaceStore.getState().pinnedProbes).toHaveLength(4);

    // Defaults start with 6 channels -> adding 2 succeeds, 3rd fails
    expect(s.toggleTimingChannel('FLAG_Z')).toBe(true);
    expect(s.toggleTimingChannel('S0')).toBe(true);
    expect(s.toggleTimingChannel('S1')).toBe(false);
    expect(useWorkspaceStore.getState().timingChannels).toHaveLength(8);

    for (let i = 0; i < 80; i += 1) {
      useWorkspaceStore.getState().toggleInputBit('B', 0);
    }
    expect(useWorkspaceStore.getState().timingHistory.length).toBe(MAX_TIMING_HISTORY);
  });

  it('runs clock cycle, async reset priority, X-Ray gate switching, and WT-01..WT-06 2-phase clock rule', () => {
    const s = useWorkspaceStore.getState();
    s.setInputVector('A', fromMsbString('1111', 4));
    s.setInputVector('B', fromMsbString('0001', 4));
    s.stepClockCycle();
    expect(toBinaryString(useWorkspaceStore.getState().registerState.RES_REG)).toBe(
      '0000',
    );
    expect(toBinaryString(useWorkspaceStore.getState().registerState.FLAG_REG)).toBe(
      '1100',
    );
    expect(useWorkspaceStore.getState().inputValues['CLK']?.[0]).toBe(0);

    s.pulseResetButton();
    expect(toBinaryString(useWorkspaceStore.getState().registerState.FLAG_REG)).toBe(
      '0000',
    );

    s.setViewMode('xray');
    expect(useWorkspaceStore.getState().xrayGate).toBe('NOT');
    expect(useWorkspaceStore.getState().zoomPath).toEqual(['NOT']);
    s.setXrayGate('NAND2');
    s.cycleXrayInput(0);
    s.cycleXrayInput(0);
    expect(useWorkspaceStore.getState().xrayInputs).toEqual(['X', 0]);

    // WT-03 Step 1 latches +7 + +1 = 1000 with flags 0011 via 2-phase clock rule
    s.loadWalkthrough('wt-03', 0);
    const wt3 = useWorkspaceStore.getState();
    expect(toBinaryString(wt3.registerState.RES_REG)).toBe('1000');
    expect(toBinaryString(wt3.registerState.FLAG_REG)).toBe('0011');
  });
});
