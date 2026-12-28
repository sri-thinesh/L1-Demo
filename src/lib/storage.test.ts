import { describe, expect, it } from 'vitest';
import {
  fromMsbString,
  getCircuitDef,
  INITIAL_REGISTERS,
  toBinaryString,
} from '../content/registry';
import {
  clearCircuitPrefs,
  getCircuitStorageKey,
  getUiStorageKey,
  loadCircuitPrefs,
  loadUiPrefs,
  saveCircuitPrefs,
  saveUiPrefs,
} from './storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key) {
      return map.get(key) ?? null;
    },
    key(idx) {
      return Array.from(map.keys())[idx] ?? null;
    },
    removeItem(key) {
      map.delete(key);
    },
    setItem(key, value) {
      map.set(key, value);
    },
  };
}

function createThrowingStorage(): Storage {
  const boom = () => {
    throw new Error('localStorage blocked');
  };
  return {
    get length() {
      return 0;
    },
    clear: boom,
    getItem: boom,
    key: boom,
    removeItem: boom,
    setItem: boom,
  };
}

describe('localStorage wrapper', () => {
  const circuit = getCircuitDef('alu-4bit-datapath')!;

  it('round-trips UI and circuit preferences cleanly', () => {
    const mem = createMemoryStorage();
    saveUiPrefs({ theme: 'dark' }, mem);
    saveUiPrefs({ clockHz: 2 }, mem);
    expect(loadUiPrefs(mem)).toEqual({
      version: 1,
      theme: 'dark',
      clockHz: 2,
    });

    saveCircuitPrefs(
      circuit.id,
      {
        inputValues: {
          A: fromMsbString('1X10', 4),
          B: fromMsbString('0101', 4),
          OP: fromMsbString('010', 3),
          REG_MODE: fromMsbString('1', 1),
          CLK: fromMsbString('0', 1),
          RST: fromMsbString('0', 1),
        },
        registerState: INITIAL_REGISTERS,
        slotDevices: { 'in-a': 'const-rail', 'out-res': 'led-bar' },
        pinnedProbes: ['C1', 'C2', 'C3', 'C4', 'A'],
        timingChannels: ['CLK', 'ALU_OUT'],
      },
      mem,
    );

    const loaded = loadCircuitPrefs(circuit, mem);
    expect(loaded).not.toBeNull();
    expect(toBinaryString(loaded!.inputValues!['A']!)).toBe('1X10');
    expect(loaded!.slotDevices).toEqual({
      'in-a': 'const-rail',
      'out-res': 'led-bar',
    });
    expect(loaded!.pinnedProbes).toEqual(['C1', 'C2', 'C3', 'C4']);
    expect(loaded!.timingChannels).toEqual(['CLK', 'ALU_OUT']);

    clearCircuitPrefs(circuit.id, mem);
    expect(loadCircuitPrefs(circuit, mem)).toBeNull();
  });

  it('resets cleanly on corrupt JSON, wrong widths, and incompatible devices', () => {
    const mem = createMemoryStorage();
    mem.setItem(getUiStorageKey(), '{bad json');
    expect(loadUiPrefs(mem)).toEqual({
      version: 1,
      theme: 'system',
      clockHz: 1,
    });

    mem.setItem(getCircuitStorageKey(circuit.id), '{"version":99}');
    expect(loadCircuitPrefs(circuit, mem)).toBeNull();

    mem.setItem(
      getCircuitStorageKey(circuit.id),
      JSON.stringify({
        version: 1,
        inputValues: { A: '01', B: '1010' },
        slotDevices: { 'in-op': 'dip-bank-4', 'in-a': 'hex-keypad' },
        pinnedProbes: ['MISSING', 'C1'],
        timingChannels: ['NOPE', 'FLAG_C'],
      }),
    );
    const loaded = loadCircuitPrefs(circuit, mem);
    expect(loaded!.inputValues!['A']).toBeUndefined();
    expect(toBinaryString(loaded!.inputValues!['B']!)).toBe('1010');
    expect(loaded!.slotDevices).toEqual({ 'in-a': 'hex-keypad' });
    expect(loaded!.pinnedProbes).toEqual(['C1']);
    expect(loaded!.timingChannels).toEqual(['FLAG_C']);
  });

  it('never throws when localStorage throws', () => {
    const broken = createThrowingStorage();
    expect(loadUiPrefs(broken)).toEqual({
      version: 1,
      theme: 'system',
      clockHz: 1,
    });
    expect(() => saveUiPrefs({ clockHz: 4 }, broken)).not.toThrow();
    expect(loadCircuitPrefs(circuit, broken)).toBeNull();
    expect(() =>
      saveCircuitPrefs(
        circuit.id,
        {
          inputValues: {},
          registerState: INITIAL_REGISTERS,
          slotDevices: {},
          pinnedProbes: [],
          timingChannels: [],
        },
        broken,
      ),
    ).not.toThrow();
    expect(() => clearCircuitPrefs(circuit.id, broken)).not.toThrow();
  });
});
