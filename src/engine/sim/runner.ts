import { assertWidth, cloneVector } from '../core/logic3';
import type {
  BitVector,
  CircuitDataDef,
  CircuitEngineDef,
  ClockEdge,
  GenericRegisterMap,
  NetRole,
  NetSnapshot,
  SimulationRun,
} from '../core/types';
import { runEventScheduler } from './scheduler';

const INPUT_ROLES: ReadonlySet<NetRole> = new Set(['input', 'control', 'clock', 'reset']);

export function createInitialSnapshot(circuit: CircuitDataDef): NetSnapshot {
  const snap: Record<string, BitVector> = {};
  for (const net of circuit.nets) {
    assertWidth(net.id, net.initialState, net.width);
    snap[net.id] = cloneVector(net.initialState);
  }
  return Object.freeze(snap);
}

/** Public simulation entry point: validates all input/register widths before scheduling. */
export function advanceStimulus(
  circuit: CircuitEngineDef,
  prevSettled: NetSnapshot,
  prevRegisters: GenericRegisterMap,
  nextInputs: Readonly<Record<string, BitVector>>,
  clockEdge: ClockEdge,
): SimulationRun {
  for (const net of circuit.nets) {
    if (!INPUT_ROLES.has(net.role)) continue;
    const vec = nextInputs[net.id];
    if (vec === undefined) {
      throw new RangeError(`Missing required input net '${net.id}'.`);
    }
    assertWidth(net.id, vec, net.width);
  }

  for (const regId of circuit.registerIds) {
    const net = circuit.nets.find((n) => n.id === regId);
    if (!net) {
      throw new RangeError(`Unknown register net '${regId}' in registerIds.`);
    }
    const vec = prevRegisters[regId];
    if (vec === undefined) {
      throw new RangeError(`Missing register state '${regId}'.`);
    }
    assertWidth(regId, vec, net.width);
  }

  return runEventScheduler(circuit, prevSettled, prevRegisters, nextInputs, clockEdge);
}
