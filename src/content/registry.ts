import {
  getCircuitDef,
  getCircuitEngine,
  INITIAL_REGISTERS,
  listCircuitDefs,
} from '../engine/circuits';
import {
  CLOCK_RATE_OPTIONS,
  DEVICES,
  getCompatibleDevicesForSlot,
  getDeviceDef,
  getSevenSegMask,
  isDeviceCompatibleWithSlot,
  listDeviceDefs,
  listInputDevices,
  listOutputDevices,
  normalizeVectorForDevice,
  SEVEN_SEG_HEX_MASKS,
  VALUE_READOUT_FORMATS,
} from './devices';
import type {
  ClockRateHz,
  DeviceId,
  SevenSegMask,
  SevenSegSegment,
  ValueReadoutFormat,
} from './devices';
import type {
  CircuitDef,
  DeviceDef,
  DeviceDirection,
  WalkthroughAction,
  WalkthroughDef,
  WalkthroughStepDef,
} from './schema';
import { wt01 } from './walkthroughs/wt-01';
import { wt02 } from './walkthroughs/wt-02';
import { wt03 } from './walkthroughs/wt-03';
import { wt04 } from './walkthroughs/wt-04';
import { wt05 } from './walkthroughs/wt-05';
import { wt06 } from './walkthroughs/wt-06';

export const WALKTHROUGHS: readonly WalkthroughDef[] = Object.freeze([
  wt01,
  wt02,
  wt03,
  wt04,
  wt05,
  wt06,
]);

const WALKTHROUGH_MAP: ReadonlyMap<string, WalkthroughDef> = new Map(
  WALKTHROUGHS.map((wt) => [wt.id, wt]),
);

export function getWalkthroughDef(id: string): WalkthroughDef | undefined {
  return WALKTHROUGH_MAP.get(id);
}

export function listWalkthroughDefs(): readonly WalkthroughDef[] {
  return WALKTHROUGHS;
}

export function listWalkthroughsForCircuit(circuitId: string): readonly WalkthroughDef[] {
  return WALKTHROUGHS.filter((wt) => wt.circuitId === circuitId);
}

export {
  CLOCK_RATE_OPTIONS,
  DEVICES,
  getCircuitDef,
  getCircuitEngine,
  getCompatibleDevicesForSlot,
  getDeviceDef,
  getSevenSegMask,
  INITIAL_REGISTERS,
  isDeviceCompatibleWithSlot,
  listCircuitDefs,
  listDeviceDefs,
  listInputDevices,
  listOutputDevices,
  normalizeVectorForDevice,
  SEVEN_SEG_HEX_MASKS,
  VALUE_READOUT_FORMATS,
};

export type {
  CircuitDef,
  ClockRateHz,
  DeviceDef,
  DeviceDirection,
  DeviceId,
  SevenSegMask,
  SevenSegSegment,
  ValueReadoutFormat,
  WalkthroughAction,
  WalkthroughDef,
  WalkthroughStepDef,
};

// Re-export pure engine runtime helpers and types so UI/app layers obey ARCHITECTURE.md Section 3.
export {
  fromMsbString,
  toBinaryString,
  toHexString,
  toSignedInt,
  toThreeStateString,
  toUnsignedInt,
} from '../engine/core/format-bits';
export { evaluateCmosGate } from '../engine/gates/cmos-xray';
export { computeCausalCone } from '../engine/sim/causal-cone';
export { computeSettledDiff } from '../engine/sim/diff';
export { advanceStimulus, createInitialSnapshot } from '../engine/sim/runner';
export { MAX_TICKS_PER_STEP, MAX_ZERO_DELAY_ITERATIONS } from '../engine/sim/scheduler';
export type {
  Bit,
  BitVector,
  CausalConeResult,
  CircuitDataDef,
  CircuitEngineDef,
  CircuitLayout,
  ClockEdge,
  CmosEvaluation,
  CmosGateType,
  GateEvent,
  GenericRegisterMap,
  LayoutNodeRect,
  LayoutPoint,
  LayoutWirePath,
  NetBitRef,
  NetDef,
  NetRole,
  NetSnapshot,
  NodeDef,
  NodeKind,
  PresetDef,
  RailPathState,
  RegisterState,
  SimulationRun,
  SimulationWarning,
  SlotDef,
  SubCircuitDef,
  TransistorState,
} from '../engine/core/types';
