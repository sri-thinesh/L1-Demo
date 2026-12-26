import type { CircuitDataDef, CircuitEngineDef } from '../core/types';
import { alu4BitDatapathDef, alu4BitDatapathEngine } from './alu-4bit-datapath';

const CIRCUIT_DEFS: Readonly<Record<string, CircuitDataDef>> = {
  [alu4BitDatapathDef.id]: alu4BitDatapathDef,
};

const CIRCUIT_ENGINES: Readonly<Record<string, CircuitEngineDef>> = {
  [alu4BitDatapathEngine.id]: alu4BitDatapathEngine,
};

export function getCircuitDef(id: string): CircuitDataDef | undefined {
  return CIRCUIT_DEFS[id];
}

export function getCircuitEngine(id: string): CircuitEngineDef | undefined {
  return CIRCUIT_ENGINES[id];
}

export function listCircuitDefs(): readonly CircuitDataDef[] {
  return Object.values(CIRCUIT_DEFS);
}

export {
  alu4BitDatapathDef,
  alu4BitDatapathEngine,
  INITIAL_REGISTERS,
} from './alu-4bit-datapath';
