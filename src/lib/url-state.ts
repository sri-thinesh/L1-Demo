import { z } from 'zod';
import {
  fromMsbString,
  getDeviceDef,
  getWalkthroughDef,
  isDeviceCompatibleWithSlot,
  toBinaryString,
} from '../content/registry';
import type {
  BitVector,
  CircuitDef,
  CmosGateType,
  RegisterState,
} from '../content/registry';
import { MAX_TIMING_CHANNELS, type StoredCircuitPrefs } from './storage';

export type WorkspaceViewMode = 'system' | 'schematic' | 'xray';

const ViewSchema = z.enum(['system', 'schematic', 'xray']);
const Bit4Schema = z.string().regex(/^[01X]{4}$/);
const Bit3Schema = z.string().regex(/^[01X]{3}$/);
const SingleBinarySchema = z.enum(['0', '1']);
const WalkthroughIdSchema = z.string().regex(/^[a-z0-9-]+$/);
const CmosGateSet = new Set<CmosGateType>(['NOT', 'NAND2', 'NOR2']);
const DEFAULT_REG_STR = 'XXXX';
const DEFAULT_REGS_LIST = ['A_REG', 'B_REG', 'RES_REG', 'FLAG_REG'] as const;

export interface WorkspaceUrlSnapshot {
  readonly inputValues: Readonly<Record<string, BitVector>>;
  readonly registerState: RegisterState;
  readonly slotDevices: Readonly<Record<string, string>>;
  readonly viewMode: WorkspaceViewMode;
  readonly zoomPath: readonly string[];
  readonly timingChannels: readonly string[];
  readonly activeWalkthroughId: string | null;
  readonly presentMode: boolean;
}

export interface ParsedWorkspaceUrl {
  readonly inputValues: Record<string, BitVector>;
  readonly registerState: RegisterState;
  readonly slotDevices: Record<string, string>;
  readonly viewMode: WorkspaceViewMode;
  readonly zoomPath: string[];
  readonly xrayGate: CmosGateType;
  readonly timingChannels: string[];
  readonly activeWalkthroughId: string | null;
  readonly presentMode: boolean;
  readonly urlResetNotice: boolean;
  readonly isFullShare: boolean;
}

function getDefaultInputs(circuit: CircuitDef): Record<string, BitVector> {
  const map: Record<string, BitVector> = {};
  for (const net of circuit.nets) {
    if (
      net.role === 'input' ||
      net.role === 'control' ||
      net.role === 'clock' ||
      net.role === 'reset'
    ) {
      map[net.id] = net.initialState;
    }
  }
  return map;
}

function getDefaultRegisters(circuit: CircuitDef): RegisterState {
  const map: Record<string, BitVector> = {};
  for (const regId of circuit.registerIds) {
    const net = circuit.nets.find((n) => n.id === regId);
    map[regId] = net
      ? net.initialState
      : fromMsbString(DEFAULT_REG_STR, DEFAULT_REG_STR.length);
  }
  return map as RegisterState;
}

function getDefaultSlotDevices(circuit: CircuitDef): Record<string, string> {
  const map: Record<string, string> = {};
  for (const slot of circuit.slots) {
    map[slot.id] = slot.defaultDevice;
  }
  return map;
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/**
 * Serializes workspace state into the canonical share query string (without leading '?').
 * Always emits v=1, a, b, op, mode; omits defaults for clk, rst, regs, slots, view, zoom, taps, wt, present.
 */
export function serializeWorkspaceUrl(
  state: WorkspaceUrlSnapshot,
  circuit: CircuitDef,
): string {
  const params = new URLSearchParams();
  const defInputs = getDefaultInputs(circuit);
  const defRegs = getDefaultRegisters(circuit);
  const defSlots = getDefaultSlotDevices(circuit);

  params.set('v', '1');
  params.set('a', toBinaryString(state.inputValues['A'] ?? defInputs['A']!));
  params.set('b', toBinaryString(state.inputValues['B'] ?? defInputs['B']!));
  params.set('op', toBinaryString(state.inputValues['OP'] ?? defInputs['OP']!));
  params.set(
    'mode',
    toBinaryString(state.inputValues['REG_MODE'] ?? defInputs['REG_MODE']!),
  );

  const clkStr = toBinaryString(
    state.inputValues['CLK'] ?? defInputs['CLK'] ?? fromMsbString('0', 1),
  );
  if (clkStr !== '0') params.set('clk', clkStr);

  const rstStr = toBinaryString(
    state.inputValues['RST'] ?? defInputs['RST'] ?? fromMsbString('0', 1),
  );
  if (rstStr !== '0') params.set('rst', rstStr);

  const regStrings = DEFAULT_REGS_LIST.map((regId) =>
    toBinaryString(
      state.registerState[regId] ?? defRegs[regId] ?? fromMsbString(DEFAULT_REG_STR, 4),
    ),
  );
  if (regStrings.some((s) => s !== DEFAULT_REG_STR)) {
    params.set('regs', regStrings.join(','));
  }

  const nonDefaultSlots = circuit.slots
    .filter((slot) => {
      const bound = state.slotDevices[slot.id];
      return bound !== undefined && bound !== defSlots[slot.id];
    })
    .map((slot) => `${slot.id}:${state.slotDevices[slot.id]}`);
  if (nonDefaultSlots.length > 0) {
    params.set('slots', nonDefaultSlots.join(','));
  }

  if (state.viewMode !== 'system') {
    params.set('view', state.viewMode);
  }

  if (state.zoomPath.length > 0) {
    params.set('zoom', state.zoomPath.join('/'));
  }

  if (!sameList(state.timingChannels, circuit.defaultTimingChannels)) {
    params.set('taps', state.timingChannels.slice(0, MAX_TIMING_CHANNELS).join(','));
  }

  if (state.activeWalkthroughId) {
    params.set('wt', state.activeWalkthroughId);
  }

  if (state.presentMode) {
    params.set('present', '1');
  }

  return params.toString();
}

/**
 * Parses URL query string with strict Zod validation and dual precedence:
 * - Full share URL (`v=1`): omitted keys resolve to circuit defaults (never stale localStorage).
 * - Partial URL (no `v`): valid keys merge over `localStorage` -> circuit defaults.
 * Unknown keys are silently ignored; malformed recognized keys set `urlResetNotice = true`.
 */
export function parseWorkspaceUrl(
  search: string,
  circuit: CircuitDef,
  storedPrefs: StoredCircuitPrefs | null = null,
): ParsedWorkspaceUrl {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  let urlResetNotice = false;

  const rawV = params.get('v');
  let isFullShare = false;
  if (rawV !== null) {
    if (rawV === '1') {
      isFullShare = true;
    } else {
      urlResetNotice = true;
    }
  }

  const base = isFullShare ? null : storedPrefs;
  const defInputs = getDefaultInputs(circuit);
  const defRegs = getDefaultRegisters(circuit);
  const defSlots = getDefaultSlotDevices(circuit);

  const inputValues: Record<string, BitVector> = {
    ...defInputs,
    ...(base?.inputValues ?? {}),
  };
  const registerState: Record<string, BitVector> = { ...defRegs };
  if (base?.registerState) {
    for (const [regId, vec] of Object.entries(base.registerState)) {
      if (vec !== undefined) {
        registerState[regId] = vec;
      }
    }
  }
  const slotDevices: Record<string, string> = {
    ...defSlots,
    ...(base?.slotDevices ?? {}),
  };
  let timingChannels: string[] = [
    ...(base?.timingChannels ?? circuit.defaultTimingChannels),
  ];

  const applyNetParam = (
    key: string,
    netId: string,
    schema: z.ZodType<string>,
    width: number,
  ) => {
    const raw = params.get(key);
    if (raw === null) return;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      inputValues[netId] = defInputs[netId]!;
      urlResetNotice = true;
      return;
    }
    inputValues[netId] = fromMsbString(parsed.data, width);
  };

  applyNetParam('a', 'A', Bit4Schema, 4);
  applyNetParam('b', 'B', Bit4Schema, 4);
  applyNetParam('op', 'OP', Bit3Schema, 3);
  applyNetParam('mode', 'REG_MODE', SingleBinarySchema, 1);
  applyNetParam('clk', 'CLK', SingleBinarySchema, 1);
  applyNetParam('rst', 'RST', SingleBinarySchema, 1);

  const rawRegs = params.get('regs');
  if (rawRegs !== null) {
    const parts = rawRegs.split(',');
    if (
      parts.length !== DEFAULT_REGS_LIST.length ||
      parts.some((p) => !Bit4Schema.safeParse(p).success)
    ) {
      for (const regId of DEFAULT_REGS_LIST) {
        registerState[regId] = defRegs[regId]!;
      }
      urlResetNotice = true;
    } else {
      DEFAULT_REGS_LIST.forEach((regId, idx) => {
        const str = parts[idx]!;
        registerState[regId] = fromMsbString(str, 4);
      });
    }
  }

  const slotMap = new Map(circuit.slots.map((s) => [s.id, s]));
  const rawSlots = params.get('slots');
  if (rawSlots !== null) {
    if (rawSlots.trim() === '') {
      urlResetNotice = true;
    } else {
      const seen = new Set<string>();
      for (const entry of rawSlots.split(',')) {
        const pieces = entry.split(':');
        if (pieces.length !== 2) {
          urlResetNotice = true;
          continue;
        }
        const [slotId, deviceId] = pieces as [string, string];
        const slot = slotMap.get(slotId);
        const device = getDeviceDef(deviceId);
        if (
          !slot ||
          !device ||
          seen.has(slotId) ||
          !isDeviceCompatibleWithSlot(device, slot)
        ) {
          if (slot) slotDevices[slotId] = slot.defaultDevice;
          urlResetNotice = true;
          continue;
        }
        seen.add(slotId);
        slotDevices[slotId] = deviceId;
      }
    }
  }

  let viewMode: WorkspaceViewMode = 'system';
  const rawView = params.get('view');
  if (rawView !== null) {
    const parsedView = ViewSchema.safeParse(rawView);
    if (!parsedView.success) {
      // Explicitly rejects legacy ?view=breadboard and any unknown view string.
      viewMode = 'system';
      urlResetNotice = true;
    } else {
      viewMode = parsedView.data;
    }
  }

  const subIds = new Set(circuit.subCircuits.map((s) => s.id));
  let zoomPath: string[] = [];
  let xrayGate: CmosGateType = 'NOT';
  const rawZoom = params.get('zoom');
  if (rawZoom !== null) {
    const parts = rawZoom.split('/').filter((s) => s.length > 0);
    if (parts.length === 0) {
      urlResetNotice = true;
    } else if (viewMode === 'system') {
      zoomPath = [];
      urlResetNotice = true;
    } else if (viewMode === 'schematic') {
      const target = parts[0];
      if (parts.length === 1 && target && subIds.has(target)) {
        zoomPath = [target];
      } else {
        zoomPath = [];
        urlResetNotice = true;
      }
    } else if (viewMode === 'xray') {
      const gate = parts[0] as CmosGateType | undefined;
      if (parts.length === 1 && gate && CmosGateSet.has(gate)) {
        zoomPath = [gate];
        xrayGate = gate;
      } else {
        zoomPath = [];
        xrayGate = 'NOT';
        urlResetNotice = true;
      }
    }
  }

  const netIds = new Set(circuit.nets.map((n) => n.id));
  const rawTaps = params.get('taps');
  if (rawTaps !== null) {
    const parts = rawTaps.split(',');
    const unique = new Set(parts);
    if (
      parts.length === 0 ||
      parts.length > MAX_TIMING_CHANNELS ||
      unique.size !== parts.length ||
      parts.some((id) => id.length === 0 || !netIds.has(id))
    ) {
      timingChannels = [...circuit.defaultTimingChannels];
      urlResetNotice = true;
    } else {
      timingChannels = parts;
    }
  }

  let activeWalkthroughId: string | null = null;
  const rawWt = params.get('wt');
  if (rawWt !== null) {
    const parsedWt = WalkthroughIdSchema.safeParse(rawWt);
    const wt = parsedWt.success ? getWalkthroughDef(parsedWt.data) : undefined;
    if (!wt || wt.circuitId !== circuit.id) {
      activeWalkthroughId = null;
      urlResetNotice = true;
    } else {
      activeWalkthroughId = wt.id;
    }
  }

  let presentMode = false;
  const rawPresent = params.get('present');
  if (rawPresent !== null) {
    if (rawPresent === '1') {
      presentMode = true;
    } else {
      presentMode = false;
      urlResetNotice = true;
    }
  }

  return {
    inputValues,
    registerState: registerState as RegisterState,
    slotDevices,
    viewMode,
    zoomPath,
    xrayGate,
    timingChannels,
    activeWalkthroughId,
    presentMode,
    urlResetNotice,
    isFullShare,
  };
}
