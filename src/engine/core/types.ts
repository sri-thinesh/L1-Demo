export type Bit = 0 | 1 | 'X';

/** LSB-first vector: index 0 is LSB, index length - 1 is MSB. */
export type BitVector = readonly Bit[];

export type ClockEdge = 'none' | 'rising' | 'falling';

export type NetSnapshot = Readonly<Record<string, BitVector>>;

export type NetRole =
  'input' | 'internal' | 'control' | 'clock' | 'reset' | 'flag' | 'output';

export type NodeKind = 'block' | 'gate' | 'register' | 'mux' | 'io-slot';

export type CmosGateType = 'NOT' | 'NAND2' | 'NOR2';

export type TransistorState = 'conducting' | 'cutoff' | 'unknown';

export type RailPathState = 'on' | 'off' | 'unknown';

export type SimulationWarning = 'oscillation-cap-hit' | 'uninitialized-register';

export interface GateEvent {
  readonly tick: number;
  readonly nodeId: string;
  readonly netId: string;
  readonly prevValue: BitVector;
  readonly nextValue: BitVector;
}

/** Extensible register map so Release 2 Harvard CPU adds arbitrary registers cleanly. */
export type GenericRegisterMap = Readonly<Record<string, BitVector>>;

export interface RegisterState extends GenericRegisterMap {
  readonly A_REG: BitVector;
  readonly B_REG: BitVector;
  readonly RES_REG: BitVector;
  readonly FLAG_REG: BitVector; // [3]=Z, [2]=C, [1]=N, [0]=V
}

export interface SimulationRun {
  readonly circuitId: string;
  readonly maxTick: number;
  readonly snapshots: readonly NetSnapshot[]; // length = maxTick + 1; index = tick t
  readonly events: readonly GateEvent[];
  readonly finalRegisters: RegisterState;
  readonly settled: boolean; // false iff tick or zero-delay iteration cap hit
  readonly warnings: readonly SimulationWarning[];
}

export interface CmosTransistorEval {
  readonly id: string;
  readonly inputIndex: number;
  readonly state: TransistorState;
}

export interface CmosEvaluation {
  readonly gateType: CmosGateType;
  readonly inputs: readonly Bit[];
  readonly pmos: readonly CmosTransistorEval[];
  readonly nmos: readonly CmosTransistorEval[];
  readonly pullupPath: RailPathState;
  readonly pulldownPath: RailPathState;
  readonly contention: boolean; // pullupPath === 'on' && pulldownPath === 'on'
  readonly floating: boolean; // pullupPath === 'off' && pulldownPath === 'off'
  readonly output: Bit;
}

export interface NetBitRef {
  readonly netId: string;
  readonly bitIndex: number; // 0 = LSB
}

export interface NetDef {
  readonly id: string;
  readonly label: string;
  readonly width: number;
  readonly initialState: BitVector;
  readonly role: NetRole;
}

export interface NodeDef {
  readonly id: string;
  readonly kind: NodeKind;
  readonly label: string;
  readonly delayTicks: number; // integer >= 0 (0 = bypass/decode/wire alias)
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  /** Structural-only upstream edges walked by computeCausalCone (ignored by scheduler). */
  readonly causalInputs?: readonly string[];
  readonly subCircuitId?: string;
  readonly cmosGateType?: CmosGateType;
}

export interface SlotDef {
  readonly id: string;
  readonly direction: 'input' | 'output';
  readonly width: number;
  readonly netId: string;
  readonly defaultDevice: string;
  readonly allowedDevices: readonly string[];
}

export interface LayoutPoint {
  readonly x: number;
  readonly y: number;
}

export interface LayoutNodeRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface LayoutWirePath {
  readonly netId: string;
  readonly points: readonly LayoutPoint[];
}

export interface CircuitLayout {
  readonly viewBox: { readonly w: number; readonly h: number };
  readonly nodes: Readonly<Record<string, LayoutNodeRect>>;
  readonly slots: Readonly<Record<string, LayoutNodeRect>>;
  readonly wires: readonly LayoutWirePath[];
}

export interface SubCircuitDef {
  readonly id: string;
  readonly name: string;
  readonly nets: readonly NetDef[];
  readonly nodes: readonly NodeDef[];
  readonly layout: CircuitLayout;
}

export interface PresetDef {
  readonly id: string;
  readonly label: string;
  readonly inputs: Readonly<Record<string, string>>; // MSB-first strings e.g. '0011'
}

/** Pure JSON-serializable circuit definition (validated by Zod in Layer 3). */
export interface CircuitDataDef {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly level: 'starter' | 'intermediate' | 'advanced';
  readonly bitWidth: number;
  readonly learningGoals: readonly string[];
  readonly registerIds: readonly string[];
  readonly defaultTimingChannels: readonly string[];
  readonly nets: readonly NetDef[];
  readonly nodes: readonly NodeDef[];
  readonly slots: readonly SlotDef[];
  readonly subCircuits: readonly SubCircuitDef[];
  readonly layouts: {
    readonly system: CircuitLayout;
    readonly schematic: CircuitLayout;
  };
  readonly presets: readonly PresetDef[];
}

export interface NodeEvalContext {
  readonly snapshot: NetSnapshot;
  readonly prevRegisters: GenericRegisterMap;
  readonly nextInputs: Readonly<Record<string, BitVector>>;
  readonly clockEdge: ClockEdge;
  readonly tick: number;
}

export type NodeEvaluator = (ctx: NodeEvalContext) => Readonly<Record<string, BitVector>>;

export type BitDepResolver = (
  outNetId: string,
  outBitIndex: number,
) => readonly NetBitRef[];

/** Runtime engine bundle separating pure functions from JSON-serializable CircuitDataDef. */
export interface CircuitEngineDef extends CircuitDataDef {
  readonly evaluators: Readonly<Record<string, NodeEvaluator>>;
  readonly bitDependencies?: Readonly<Record<string, BitDepResolver>>;
}

export interface CausalConeResult {
  readonly netIds: ReadonlySet<string>;
  readonly nodeIds: ReadonlySet<string>;
  readonly netBits: ReadonlySet<string>; // 'NET_ID:bitIndex' keys
}
