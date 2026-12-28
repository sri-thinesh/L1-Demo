import { create } from 'zustand';
import {
  advanceStimulus,
  createInitialSnapshot,
  fromMsbString,
  getCircuitDef,
  getCircuitEngine,
  getDeviceDef,
  getWalkthroughDef,
  INITIAL_REGISTERS,
  isDeviceCompatibleWithSlot,
  normalizeVectorForDevice,
} from '../content/registry';
import type {
  Bit,
  BitVector,
  CircuitDef,
  CircuitEngineDef,
  ClockEdge,
  ClockRateHz,
  CmosGateType,
  NetSnapshot,
  RegisterState,
  SimulationRun,
  WalkthroughStepDef,
} from '../content/registry';
import {
  clearCircuitPrefs,
  loadCircuitPrefs,
  loadUiPrefs,
  MAX_PINNED_PROBES,
  MAX_TIMING_CHANNELS,
  saveCircuitPrefs,
  saveUiPrefs,
} from '../lib/storage';
import { parseWorkspaceUrl, type WorkspaceViewMode } from '../lib/url-state';

export const MAX_TIMING_HISTORY = 64;

export type DrawerKind = null | 'inspector' | 'walkthrough' | 'timing';

export interface PlaybackState {
  readonly tickIndex: number;
  readonly playing: boolean;
  readonly clockHz: ClockRateHz;
  readonly autoRun: boolean;
}

export interface ActiveWalkthroughState {
  readonly id: string;
  readonly stepIndex: number;
}

export interface WorkspaceStateData {
  readonly circuitId: string;
  readonly inputValues: Record<string, BitVector>;
  readonly registerState: RegisterState;
  readonly prevSettledSnapshot: NetSnapshot;
  readonly currentRun: SimulationRun;
  readonly slotDevices: Record<string, string>;
  readonly viewMode: WorkspaceViewMode;
  readonly zoomPath: string[];
  readonly xrayGate: CmosGateType;
  readonly xrayInputs: Bit[];
  readonly playback: PlaybackState;
  readonly selectedCausalNet: string | null;
  readonly diffEnabled: boolean;
  readonly pinnedProbes: string[];
  readonly timingChannels: string[];
  readonly timingHistory: NetSnapshot[];
  readonly activeWalkthrough: ActiveWalkthroughState | null;
  readonly openDrawer: DrawerKind;
  readonly presentMode: boolean;
  readonly muted: boolean;
  readonly urlResetNotice: boolean;
}

export interface WorkspaceActions {
  hydrateCircuit: (circuitId: string, search?: string, storage?: Storage | null) => void;
  setInputVector: (
    netId: string,
    nextVector: BitVector,
    opts?: { startAtZero?: boolean },
  ) => void;
  setInputBit: (netId: string, bitIndex: number, value: Bit) => void;
  toggleInputBit: (netId: string, bitIndex: number) => void;
  pulseResetButton: () => void;
  stepClockCycle: (opts?: { startAtZero?: boolean }) => void;
  toggleClockHalfEdge: () => void;
  setClockAutoRun: (autoRun: boolean) => void;
  setPlaybackPlaying: (playing: boolean) => void;
  setClockHz: (hz: ClockRateHz) => void;
  stepTick: () => void;
  resetTicks: () => void;
  setViewMode: (mode: WorkspaceViewMode) => void;
  zoomInto: (targetId: string) => void;
  zoomOut: () => void;
  setZoomPath: (path: string[]) => void;
  setXrayGate: (gate: CmosGateType) => void;
  setXrayInput: (index: number, value: Bit) => void;
  cycleXrayInput: (index: number) => void;
  setSlotDevice: (slotId: string, deviceId: string) => void;
  setSelectedCausalNet: (target: string | null) => void;
  toggleDiffEnabled: () => void;
  setDiffEnabled: (enabled: boolean) => void;
  pinProbe: (netId: string) => boolean;
  unpinProbe: (netId: string) => void;
  toggleTimingChannel: (netId: string) => boolean;
  setTimingChannels: (channels: string[]) => void;
  loadWalkthrough: (id: string, stepIndex?: number) => void;
  stepWalkthrough: (delta: -1 | 1) => void;
  closeWalkthrough: () => void;
  setOpenDrawer: (drawer: DrawerKind) => void;
  setPresentMode: (enabled: boolean) => void;
  setMuted: (muted: boolean) => void;
  dismissUrlResetNotice: () => void;
  resetWorkspace: () => void;
}

export type WorkspaceStore = WorkspaceStateData & WorkspaceActions;

const DEFAULT_CIRCUIT_ID = 'alu-4bit-datapath';
const CMOS_GATES = new Set<CmosGateType>(['NOT', 'NAND2', 'NOR2']);

function requireCircuitEngine(circuitId: string): CircuitEngineDef {
  const engine = getCircuitEngine(circuitId);
  if (!engine) {
    throw new RangeError(`Unknown circuit engine '${circuitId}'.`);
  }
  return engine;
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

function getDefaultSlots(circuit: CircuitDef): Record<string, string> {
  const map: Record<string, string> = {};
  for (const slot of circuit.slots) {
    map[slot.id] = slot.defaultDevice;
  }
  return map;
}

function appendHistory(
  history: readonly NetSnapshot[],
  snapshot: NetSnapshot,
): NetSnapshot[] {
  const next = [...history, snapshot];
  if (next.length > MAX_TIMING_HISTORY) {
    return next.slice(next.length - MAX_TIMING_HISTORY);
  }
  return next;
}

function parsePresetOverlay(
  preset: Readonly<Record<string, string>>,
  base: Readonly<Record<string, BitVector>>,
): Record<string, BitVector> {
  const next: Record<string, BitVector> = { ...base };
  for (const [netId, msbStr] of Object.entries(preset)) {
    next[netId] = fromMsbString(msbStr, msbStr.length);
  }
  return next;
}

function normalizeAllInputsForSlots(
  circuit: CircuitDef,
  inputs: Readonly<Record<string, BitVector>>,
  slotDevices: Readonly<Record<string, string>>,
): Record<string, BitVector> {
  const next: Record<string, BitVector> = { ...inputs };
  for (const slot of circuit.slots) {
    if (slot.direction !== 'input') continue;
    const deviceId = slotDevices[slot.id];
    const device = deviceId ? getDeviceDef(deviceId) : undefined;
    const vec = next[slot.netId];
    if (device && vec) {
      next[slot.netId] = normalizeVectorForDevice(device, vec);
    }
  }
  return next;
}

function buildInitialState(circuitId: string): WorkspaceStateData {
  const engine = requireCircuitEngine(circuitId);
  const inputs = getDefaultInputs(engine);
  const initialSnap = createInitialSnapshot(engine);
  const run = advanceStimulus(engine, initialSnap, INITIAL_REGISTERS, inputs, 'none');
  const settled = run.snapshots[run.maxTick] ?? initialSnap;

  return {
    circuitId: engine.id,
    inputValues: inputs,
    registerState: run.finalRegisters,
    prevSettledSnapshot: initialSnap,
    currentRun: run,
    slotDevices: getDefaultSlots(engine),
    viewMode: 'system',
    zoomPath: [],
    xrayGate: 'NOT',
    xrayInputs: [0],
    playback: {
      tickIndex: run.maxTick,
      playing: false,
      clockHz: 1,
      autoRun: false,
    },
    selectedCausalNet: null,
    diffEnabled: false,
    pinnedProbes: [],
    timingChannels: [...engine.defaultTimingChannels],
    timingHistory: [settled],
    activeWalkthrough: null,
    openDrawer: null,
    presentMode: false,
    muted: true,
    urlResetNotice: false,
  };
}

function defaultXrayInputsFor(gate: CmosGateType): Bit[] {
  return gate === 'NOT' ? [0] : [0, 0];
}

function persistCurrent(state: WorkspaceStateData): void {
  saveCircuitPrefs(state.circuitId, {
    inputValues: state.inputValues,
    registerState: state.registerState,
    slotDevices: state.slotDevices,
    pinnedProbes: state.pinnedProbes,
    timingChannels: state.timingChannels,
  });
}

function applyWalkthroughStep(
  state: WorkspaceStateData,
  engine: CircuitEngineDef,
  wtId: string,
  step: WalkthroughStepDef,
  stepIndex: number,
  options: { applyWtBase: boolean },
): Partial<WorkspaceStateData> {
  const wt = getWalkthroughDef(wtId);
  if (!wt) return {};

  let inputs: Record<string, BitVector> = { ...state.inputValues };
  let slotDevices: Record<string, string> = { ...state.slotDevices };
  let prevSettled =
    state.currentRun.snapshots[state.currentRun.maxTick] ?? state.prevSettledSnapshot;
  let regs: RegisterState = state.registerState;
  let currentRun = state.currentRun;
  let history = state.timingHistory;

  if (options.applyWtBase) {
    slotDevices = {
      ...getDefaultSlots(engine),
      ...(wt.slotDevices ?? {}),
    };
    const seedSnap = createInitialSnapshot(engine);
    regs = INITIAL_REGISTERS;
    prevSettled = seedSnap;
    inputs = getDefaultInputs(engine);
    history = [];

    if (wt.baselinePreset) {
      inputs = parsePresetOverlay(wt.baselinePreset, inputs);
      const baseRun = advanceStimulus(engine, seedSnap, regs, inputs, 'none');
      prevSettled = baseRun.snapshots[baseRun.maxTick] ?? seedSnap;
      regs = baseRun.finalRegisters;
      history = appendHistory(history, prevSettled);
    }

    inputs = parsePresetOverlay(wt.preset, inputs);
    currentRun = advanceStimulus(engine, prevSettled, regs, inputs, 'none');
    regs = currentRun.finalRegisters;
    history = appendHistory(
      history,
      currentRun.snapshots[currentRun.maxTick] ?? prevSettled,
    );
  }

  if (step.slotDevices) {
    slotDevices = { ...slotDevices, ...step.slotDevices };
  }

  if (step.baselinePreset) {
    inputs = parsePresetOverlay(step.baselinePreset, inputs);
    const baseRun = advanceStimulus(engine, prevSettled, regs, inputs, 'none');
    prevSettled = baseRun.snapshots[baseRun.maxTick] ?? prevSettled;
    regs = baseRun.finalRegisters;
    history = appendHistory(history, prevSettled);
  }

  if (step.preset) {
    const prior = currentRun.snapshots[currentRun.maxTick] ?? state.prevSettledSnapshot;
    prevSettled = prior;
    inputs = parsePresetOverlay(step.preset, inputs);
    currentRun = advanceStimulus(engine, prior, regs, inputs, 'none');
    regs = currentRun.finalRegisters;
    history = appendHistory(history, currentRun.snapshots[currentRun.maxTick] ?? prior);
  }

  // 2-phase clock rule (WALKTHROUGHS.md): settle combinational preset first, THEN latch rising edge.
  if (step.action === 'triggerClockRising') {
    const preEdge = currentRun.snapshots[currentRun.maxTick] ?? state.prevSettledSnapshot;
    const risingInputs = { ...inputs, CLK: fromMsbString('1', 1) };
    const riseRun = advanceStimulus(engine, preEdge, regs, risingInputs, 'rising');
    const postRise = riseRun.snapshots[riseRun.maxTick] ?? preEdge;
    regs = riseRun.finalRegisters;
    currentRun = riseRun;
    if (!step.preset) {
      prevSettled = preEdge;
    }
    history = appendHistory(history, postRise);

    const fallingInputs = { ...risingInputs, CLK: fromMsbString('0', 1) };
    const fallRun = advanceStimulus(engine, postRise, regs, fallingInputs, 'falling');
    inputs = fallingInputs;
    regs = fallRun.finalRegisters;
  }

  const tickIndex = step.action === 'tickReset' ? 0 : currentRun.maxTick;
  const xrayGate =
    step.view === 'xray' &&
    step.zoomPath[0] &&
    CMOS_GATES.has(step.zoomPath[0] as CmosGateType)
      ? (step.zoomPath[0] as CmosGateType)
      : state.xrayGate;

  return {
    inputValues: inputs,
    registerState: regs,
    prevSettledSnapshot: prevSettled,
    currentRun,
    slotDevices,
    viewMode: step.view,
    zoomPath: [...step.zoomPath],
    xrayGate,
    xrayInputs: step.view === 'xray' ? defaultXrayInputsFor(xrayGate) : state.xrayInputs,
    playback: {
      ...state.playback,
      tickIndex,
      playing: false,
      autoRun: false,
    },
    selectedCausalNet:
      step.selectedCausalNet !== undefined ? step.selectedCausalNet : null,
    diffEnabled: step.diffEnabled ?? false,
    pinnedProbes: step.pinnedProbes
      ? [...step.pinnedProbes].slice(0, MAX_PINNED_PROBES)
      : state.pinnedProbes,
    timingChannels: step.timingChannels
      ? [...step.timingChannels].slice(0, MAX_TIMING_CHANNELS)
      : state.timingChannels,
    timingHistory: history,
    activeWalkthrough: { id: wtId, stepIndex },
    openDrawer: step.openTimingStrip ? 'timing' : 'walkthrough',
  };
}

export const useWorkspaceStore = create<WorkspaceStore>()((set, get) => ({
  ...buildInitialState(DEFAULT_CIRCUIT_ID),

  hydrateCircuit: (circuitId, search = '', storage) => {
    const engine = getCircuitEngine(circuitId);
    if (!engine) return;

    const storedCircuit = loadCircuitPrefs(engine, storage);
    const uiPrefs = loadUiPrefs(storage);
    const parsed = parseWorkspaceUrl(search, engine, storedCircuit);
    const normalizedInputs = normalizeAllInputsForSlots(
      engine,
      parsed.inputValues,
      parsed.slotDevices,
    );
    const baseSnap = createInitialSnapshot(engine);
    const run = advanceStimulus(
      engine,
      baseSnap,
      parsed.registerState,
      normalizedInputs,
      'none',
    );
    const settled = run.snapshots[run.maxTick] ?? baseSnap;

    const pinnedProbes = parsed.isFullShare
      ? []
      : storedCircuit?.pinnedProbes
        ? [...storedCircuit.pinnedProbes]
        : [];

    const nextBase: WorkspaceStateData = {
      circuitId: engine.id,
      inputValues: normalizedInputs,
      registerState: run.finalRegisters,
      prevSettledSnapshot: baseSnap,
      currentRun: run,
      slotDevices: parsed.slotDevices,
      viewMode: parsed.viewMode,
      zoomPath: parsed.zoomPath,
      xrayGate: parsed.xrayGate,
      xrayInputs: defaultXrayInputsFor(parsed.xrayGate),
      playback: {
        tickIndex: run.maxTick,
        playing: false,
        clockHz: uiPrefs.clockHz,
        autoRun: false,
      },
      selectedCausalNet: null,
      diffEnabled: false,
      pinnedProbes,
      timingChannels: parsed.timingChannels,
      timingHistory: [settled],
      activeWalkthrough: null,
      openDrawer: null,
      presentMode: parsed.presentMode,
      muted: true,
      urlResetNotice: parsed.urlResetNotice,
    };

    if (parsed.activeWalkthroughId && !parsed.isFullShare) {
      const wt = getWalkthroughDef(parsed.activeWalkthroughId);
      const step0 = wt?.steps[0];
      if (wt && step0) {
        set({
          ...nextBase,
          ...applyWalkthroughStep(nextBase, engine, wt.id, step0, 0, {
            applyWtBase: true,
          }),
        });
        return;
      }
    }

    if (parsed.activeWalkthroughId) {
      const wt = getWalkthroughDef(parsed.activeWalkthroughId);
      set({
        ...nextBase,
        activeWalkthrough: wt ? { id: wt.id, stepIndex: 0 } : null,
      });
      return;
    }

    set(nextBase);
  },

  setInputVector: (netId, nextVector, opts) => {
    const state = get();
    const engine = requireCircuitEngine(state.circuitId);
    const prevBit = state.inputValues[netId]?.[0];
    const nextBit = nextVector[0];
    let clockEdge: ClockEdge = 'none';
    if (netId === 'CLK') {
      if (prevBit === 0 && nextBit === 1) clockEdge = 'rising';
      else if (prevBit === 1 && nextBit === 0) clockEdge = 'falling';
    }
    const prevSettled =
      state.currentRun.snapshots[state.currentRun.maxTick] ?? state.prevSettledSnapshot;
    const nextInputs = { ...state.inputValues, [netId]: nextVector };
    const run = advanceStimulus(
      engine,
      prevSettled,
      state.registerState,
      nextInputs,
      clockEdge,
    );
    const settled = run.snapshots[run.maxTick] ?? prevSettled;
    const nextState: Partial<WorkspaceStateData> = {
      inputValues: nextInputs,
      registerState: run.finalRegisters,
      prevSettledSnapshot: prevSettled,
      currentRun: run,
      playback: {
        ...state.playback,
        tickIndex: opts?.startAtZero ? 0 : run.maxTick,
        playing: false,
      },
      timingHistory: appendHistory(state.timingHistory, settled),
    };
    set(nextState);
    persistCurrent({ ...state, ...nextState });
  },

  setInputBit: (netId, bitIndex, value) => {
    const current = get().inputValues[netId];
    if (!current || bitIndex < 0 || bitIndex >= current.length) return;
    const next = current.map((b, i) => (i === bitIndex ? value : b));
    get().setInputVector(netId, Object.freeze(next));
  },

  toggleInputBit: (netId, bitIndex) => {
    const current = get().inputValues[netId];
    if (!current || bitIndex < 0 || bitIndex >= current.length) return;
    const curBit = current[bitIndex];
    get().setInputBit(netId, bitIndex, curBit === 1 ? 0 : 1);
  },

  pulseResetButton: () => {
    const state = get();
    const engine = requireCircuitEngine(state.circuitId);
    const prevSettled =
      state.currentRun.snapshots[state.currentRun.maxTick] ?? state.prevSettledSnapshot;
    const assertInputs = { ...state.inputValues, RST: fromMsbString('1', 1) };
    const assertRun = advanceStimulus(
      engine,
      prevSettled,
      state.registerState,
      assertInputs,
      'none',
    );
    const postAssert = assertRun.snapshots[assertRun.maxTick] ?? prevSettled;
    const releaseInputs = { ...assertInputs, RST: fromMsbString('0', 1) };
    const releaseRun = advanceStimulus(
      engine,
      postAssert,
      assertRun.finalRegisters,
      releaseInputs,
      'none',
    );
    const settled = releaseRun.snapshots[releaseRun.maxTick] ?? postAssert;
    const nextState: Partial<WorkspaceStateData> = {
      inputValues: releaseInputs,
      registerState: releaseRun.finalRegisters,
      prevSettledSnapshot: prevSettled,
      currentRun: assertRun,
      playback: {
        ...state.playback,
        tickIndex: assertRun.maxTick,
        playing: false,
      },
      timingHistory: appendHistory(state.timingHistory, settled),
    };
    set(nextState);
    persistCurrent({ ...state, ...nextState });
  },

  stepClockCycle: (opts) => {
    const state = get();
    const engine = requireCircuitEngine(state.circuitId);
    const prevSettled =
      state.currentRun.snapshots[state.currentRun.maxTick] ?? state.prevSettledSnapshot;
    const riseInputs = { ...state.inputValues, CLK: fromMsbString('1', 1) };
    const riseRun = advanceStimulus(
      engine,
      prevSettled,
      state.registerState,
      riseInputs,
      'rising',
    );
    const postRise = riseRun.snapshots[riseRun.maxTick] ?? prevSettled;
    const fallInputs = { ...riseInputs, CLK: fromMsbString('0', 1) };
    const fallRun = advanceStimulus(
      engine,
      postRise,
      riseRun.finalRegisters,
      fallInputs,
      'falling',
    );
    const nextState: Partial<WorkspaceStateData> = {
      inputValues: fallInputs,
      registerState: fallRun.finalRegisters,
      prevSettledSnapshot: prevSettled,
      currentRun: riseRun,
      playback: {
        ...state.playback,
        tickIndex: opts?.startAtZero ? 0 : riseRun.maxTick,
        playing: false,
      },
      timingHistory: appendHistory(state.timingHistory, postRise),
    };
    set(nextState);
    persistCurrent({ ...state, ...nextState });
  },

  toggleClockHalfEdge: () => {
    const cur = get().inputValues['CLK']?.[0] ?? 0;
    get().setInputVector('CLK', fromMsbString(cur === 1 ? '0' : '1', 1));
  },

  setClockAutoRun: (autoRun) => {
    set((state) => ({
      playback: { ...state.playback, autoRun },
    }));
  },

  setPlaybackPlaying: (playing) => {
    set((state) => ({
      playback: { ...state.playback, playing },
    }));
  },

  setClockHz: (hz) => {
    set((state) => ({
      playback: { ...state.playback, clockHz: hz },
    }));
    saveUiPrefs({ clockHz: hz });
  },

  stepTick: () => {
    set((state) => {
      const nextTick = Math.min(state.playback.tickIndex + 1, state.currentRun.maxTick);
      const finished = nextTick >= state.currentRun.maxTick;
      return {
        playback: {
          ...state.playback,
          tickIndex: nextTick,
          playing: finished ? false : state.playback.playing,
        },
      };
    });
  },

  resetTicks: () => {
    set((state) => ({
      playback: { ...state.playback, tickIndex: 0, playing: false },
    }));
  },

  setViewMode: (mode) => {
    set((state) => {
      if (mode === 'system') {
        return { viewMode: 'system', zoomPath: [] };
      }
      if (mode === 'xray') {
        const gate = state.xrayGate;
        return {
          viewMode: 'xray',
          zoomPath: [gate],
          xrayInputs:
            state.viewMode === 'xray' ? state.xrayInputs : defaultXrayInputsFor(gate),
        };
      }
      return {
        viewMode: 'schematic',
        zoomPath: state.viewMode === 'xray' ? [] : state.zoomPath,
      };
    });
  },

  zoomInto: (targetId) => {
    const state = get();
    if (CMOS_GATES.has(targetId as CmosGateType)) {
      const gate = targetId as CmosGateType;
      set({
        viewMode: 'xray',
        zoomPath: [gate],
        xrayGate: gate,
        xrayInputs: defaultXrayInputsFor(gate),
      });
      return;
    }
    const def = getCircuitDef(state.circuitId);
    if (def?.subCircuits.some((s) => s.id === targetId)) {
      set({ viewMode: 'schematic', zoomPath: [targetId] });
    }
  },

  zoomOut: () => {
    set((state) => {
      if (state.viewMode === 'xray') {
        return { viewMode: 'schematic', zoomPath: [] };
      }
      if (state.viewMode === 'schematic' && state.zoomPath.length > 0) {
        return { zoomPath: state.zoomPath.slice(0, -1) };
      }
      return { viewMode: 'system', zoomPath: [] };
    });
  },

  setZoomPath: (path) => {
    set({ zoomPath: [...path] });
  },

  setXrayGate: (gate) => {
    set({
      viewMode: 'xray',
      xrayGate: gate,
      zoomPath: [gate],
      xrayInputs: defaultXrayInputsFor(gate),
    });
  },

  setXrayInput: (index, value) => {
    set((state) => {
      if (index < 0 || index >= state.xrayInputs.length) return state;
      return {
        xrayInputs: state.xrayInputs.map((b, i) => (i === index ? value : b)),
      };
    });
  },

  cycleXrayInput: (index) => {
    const cur = get().xrayInputs[index];
    if (cur === undefined) return;
    const next: Bit = cur === 0 ? 1 : cur === 1 ? 'X' : 0;
    get().setXrayInput(index, next);
  },

  setSlotDevice: (slotId, deviceId) => {
    const state = get();
    const def = getCircuitDef(state.circuitId);
    const slot = def?.slots.find((s) => s.id === slotId);
    const device = getDeviceDef(deviceId);
    if (!slot || !device || !isDeviceCompatibleWithSlot(device, slot)) return;

    const nextSlots = { ...state.slotDevices, [slotId]: deviceId };
    set({ slotDevices: nextSlots });

    // DEVICES.md Section 1 rule 4: switching away from const-rail holding 'X' to binary-only normalizes 'X' -> 0.
    if (slot.direction === 'input') {
      const currentVec = state.inputValues[slot.netId];
      if (currentVec) {
        const normalized = normalizeVectorForDevice(device, currentVec);
        if (normalized !== currentVec) {
          get().setInputVector(slot.netId, normalized);
          return;
        }
      }
    }
    persistCurrent({ ...state, slotDevices: nextSlots });
  },

  setSelectedCausalNet: (target) => {
    set((state) => ({
      selectedCausalNet: state.selectedCausalNet === target ? null : target,
    }));
  },

  toggleDiffEnabled: () => {
    set((state) => ({ diffEnabled: !state.diffEnabled }));
  },

  setDiffEnabled: (enabled) => {
    set({ diffEnabled: enabled });
  },

  pinProbe: (netId) => {
    const state = get();
    if (
      state.pinnedProbes.includes(netId) ||
      state.pinnedProbes.length >= MAX_PINNED_PROBES
    ) {
      return false;
    }
    const next = [...state.pinnedProbes, netId];
    set({ pinnedProbes: next });
    persistCurrent({ ...state, pinnedProbes: next });
    return true;
  },

  unpinProbe: (netId) => {
    const state = get();
    const next = state.pinnedProbes.filter((id) => id !== netId);
    set({ pinnedProbes: next });
    persistCurrent({ ...state, pinnedProbes: next });
  },

  toggleTimingChannel: (netId) => {
    const state = get();
    if (state.timingChannels.includes(netId)) {
      const next = state.timingChannels.filter((id) => id !== netId);
      set({ timingChannels: next });
      persistCurrent({ ...state, timingChannels: next });
      return true;
    }
    if (state.timingChannels.length >= MAX_TIMING_CHANNELS) {
      return false;
    }
    const next = [...state.timingChannels, netId];
    set({ timingChannels: next });
    persistCurrent({ ...state, timingChannels: next });
    return true;
  },

  setTimingChannels: (channels) => {
    const state = get();
    const next = [...new Set(channels)].slice(0, MAX_TIMING_CHANNELS);
    set({ timingChannels: next });
    persistCurrent({ ...state, timingChannels: next });
  },

  loadWalkthrough: (id, stepIndex = 0) => {
    const state = get();
    const engine = getCircuitEngine(state.circuitId);
    const wt = getWalkthroughDef(id);
    if (!engine || !wt || wt.circuitId !== engine.id) return;
    const clampedIdx = Math.max(0, Math.min(stepIndex, wt.steps.length - 1));
    const step = wt.steps[clampedIdx];
    if (!step) return;
    set(
      applyWalkthroughStep(state, engine, wt.id, step, clampedIdx, {
        applyWtBase: true,
      }),
    );
  },

  stepWalkthrough: (delta) => {
    const state = get();
    if (!state.activeWalkthrough) return;
    const engine = getCircuitEngine(state.circuitId);
    const wt = getWalkthroughDef(state.activeWalkthrough.id);
    if (!engine || !wt) return;
    const nextIdx = state.activeWalkthrough.stepIndex + delta;
    if (nextIdx < 0 || nextIdx >= wt.steps.length) return;
    const step = wt.steps[nextIdx];
    if (!step) return;
    set(
      applyWalkthroughStep(state, engine, wt.id, step, nextIdx, {
        applyWtBase: false,
      }),
    );
  },

  closeWalkthrough: () => {
    set((state) => ({
      activeWalkthrough: null,
      openDrawer: state.openDrawer === 'walkthrough' ? null : state.openDrawer,
    }));
  },

  setOpenDrawer: (drawer) => {
    set((state) => ({
      openDrawer: state.openDrawer === drawer ? null : drawer,
    }));
  },

  setPresentMode: (enabled) => {
    set({ presentMode: enabled });
  },

  setMuted: (muted) => {
    set({ muted });
  },

  dismissUrlResetNotice: () => {
    set({ urlResetNotice: false });
  },

  resetWorkspace: () => {
    const state = get();
    clearCircuitPrefs(state.circuitId);
    set(buildInitialState(state.circuitId));
  },
}));
