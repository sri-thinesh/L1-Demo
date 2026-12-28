import { evaluateLogicUnit4Bit, evaluateShifter4Bit } from '../blocks/alu-4bit';
import {
  evaluateFlagCV,
  evaluateFlagZN,
  packFlagReg,
  unpackFlagReg,
} from '../blocks/flags';
import {
  evaluateAdder4Bit,
  evaluateFullAdder,
  evaluateSubCtrl,
} from '../blocks/full-adder';
import { mux8Bus } from '../blocks/mux';
import { evaluateRegister } from '../blocks/register';
import { fromMsbString } from '../core/format-bits';
import { freezeVector, getBitAt } from '../core/logic3';
import type {
  Bit,
  BitDepResolver,
  BitVector,
  CircuitDataDef,
  CircuitEngineDef,
  CircuitLayout,
  NetBitRef,
  NetDef,
  NetSnapshot,
  NodeDef,
  NodeEvaluator,
  RegisterState,
  SubCircuitDef,
} from '../core/types';

function net(
  id: string,
  width: number,
  role: NetDef['role'],
  initialMsb: string,
  label = id,
): NetDef {
  return {
    id,
    label,
    width,
    role,
    initialState: fromMsbString(initialMsb, width),
  };
}

function readNet(snap: NetSnapshot, id: string): BitVector {
  const vec = snap[id];
  if (!vec) {
    throw new RangeError(`Snapshot missing net '${id}'.`);
  }
  return vec;
}

function readBit(snap: NetSnapshot, id: string, index = 0): Bit {
  return getBitAt(readNet(snap, id), index, id);
}

function bitsOf(netId: string, width: number): NetBitRef[] {
  return Array.from({ length: width }, (_, bitIndex) => ({ netId, bitIndex }));
}

export const INITIAL_REGISTERS: RegisterState = Object.freeze({
  A_REG: fromMsbString('XXXX', 4),
  B_REG: fromMsbString('XXXX', 4),
  RES_REG: fromMsbString('XXXX', 4),
  FLAG_REG: fromMsbString('XXXX', 4),
});

const TOP_NETS: readonly NetDef[] = [
  net('A', 4, 'input', '0011', 'A[3:0]'),
  net('B', 4, 'input', '0100', 'B[3:0]'),
  net('OP', 3, 'control', '000', 'OP[2:0]'),
  net('REG_MODE', 1, 'control', '0', 'REG_MODE'),
  net('CLK', 1, 'clock', '0', 'CLK'),
  net('RST', 1, 'reset', '0', 'RST'),
  net('A_REG', 4, 'internal', 'XXXX', 'A_REG[3:0]'),
  net('B_REG', 4, 'internal', 'XXXX', 'B_REG[3:0]'),
  net('RES_REG', 4, 'output', 'XXXX', 'RES_REG[3:0]'),
  net('FLAG_REG', 4, 'flag', 'XXXX', 'FLAG_REG[ZCNV]'),
  net('A_BUS', 4, 'internal', '0011', 'A_BUS[3:0]'),
  net('B_BUS', 4, 'internal', '0100', 'B_BUS[3:0]'),
  net('SUB_EN', 1, 'internal', '0', 'SUB_EN'),
  net('B_EFF', 4, 'internal', '0100', 'B_EFF[3:0]'),
  net('C0', 1, 'internal', '0', 'C0'),
  net('C1', 1, 'internal', '0', 'C1'),
  net('C2', 1, 'internal', '0', 'C2'),
  net('C3', 1, 'internal', '0', 'C3'),
  net('C4', 1, 'internal', '0', 'C4'),
  net('S0', 1, 'internal', '1', 'S0'),
  net('S1', 1, 'internal', '1', 'S1'),
  net('S2', 1, 'internal', '1', 'S2'),
  net('S3', 1, 'internal', '0', 'S3'),
  net('ADD_SUM', 4, 'internal', '0111', 'ADD_SUM[3:0]'),
  net('LOGIC_AND', 4, 'internal', '0000', 'AND[3:0]'),
  net('LOGIC_OR', 4, 'internal', '0111', 'OR[3:0]'),
  net('LOGIC_XOR', 4, 'internal', '0111', 'XOR[3:0]'),
  net('LOGIC_NOT', 4, 'internal', '1100', 'NOT[3:0]'),
  net('SHIFT_L', 4, 'internal', '0110', 'SHL[3:0]'),
  net('SHIFT_R', 4, 'internal', '0001', 'SHR[3:0]'),
  net('ALU_OUT', 4, 'output', '0111', 'ALU_OUT[3:0]'),
  net('FLAG_Z_RAW', 1, 'internal', '0', 'Z_RAW'),
  net('FLAG_C_RAW', 1, 'internal', '0', 'C_RAW'),
  net('FLAG_N_RAW', 1, 'internal', '0', 'N_RAW'),
  net('FLAG_V_RAW', 1, 'internal', '0', 'V_RAW'),
  net('FLAGS', 4, 'flag', 'XXXX', 'FLAGS[ZCNV]'),
  net('FLAG_C', 1, 'flag', 'X', 'FLAG_C'),
  net('FLAG_Z', 1, 'flag', 'X', 'FLAG_Z'),
];

const TOP_NODES: readonly NodeDef[] = [
  {
    id: 'bypass-mux-a',
    kind: 'mux',
    label: 'Bypass A',
    delayTicks: 0,
    inputs: ['A', 'A_REG', 'REG_MODE'],
    outputs: ['A_BUS'],
  },
  {
    id: 'bypass-mux-b',
    kind: 'mux',
    label: 'Bypass B',
    delayTicks: 0,
    inputs: ['B', 'B_REG', 'REG_MODE'],
    outputs: ['B_BUS'],
  },
  {
    id: 'sub-ctrl',
    kind: 'block',
    label: 'SUB Ctrl',
    delayTicks: 0,
    inputs: ['OP', 'B_BUS'],
    outputs: ['SUB_EN', 'C0', 'B_EFF'],
  },
  {
    id: 'fa0',
    kind: 'block',
    label: 'FA0',
    delayTicks: 2,
    inputs: ['A_BUS', 'B_EFF', 'C0'],
    outputs: ['S0', 'C1'],
    subCircuitId: 'adder-4bit',
  },
  {
    id: 'fa1',
    kind: 'block',
    label: 'FA1',
    delayTicks: 2,
    inputs: ['A_BUS', 'B_EFF', 'C1'],
    outputs: ['S1', 'C2'],
    subCircuitId: 'adder-4bit',
  },
  {
    id: 'fa2',
    kind: 'block',
    label: 'FA2',
    delayTicks: 2,
    inputs: ['A_BUS', 'B_EFF', 'C2'],
    outputs: ['S2', 'C3'],
    subCircuitId: 'adder-4bit',
  },
  {
    id: 'fa3',
    kind: 'block',
    label: 'FA3',
    delayTicks: 2,
    inputs: ['A_BUS', 'B_EFF', 'C3'],
    outputs: ['S3', 'C4'],
    subCircuitId: 'adder-4bit',
  },
  {
    id: 'adder-4bit',
    kind: 'block',
    label: '4-bit Adder',
    delayTicks: 8,
    inputs: ['A_BUS', 'B_EFF', 'C0'],
    outputs: ['ADD_SUM'],
    causalInputs: ['S0', 'S1', 'S2', 'S3', 'C1', 'C2', 'C3', 'C4'],
    subCircuitId: 'adder-4bit',
  },
  {
    id: 'logic-unit-4bit',
    kind: 'block',
    label: 'Logic Unit',
    delayTicks: 2,
    inputs: ['A_BUS', 'B_BUS'],
    outputs: ['LOGIC_AND', 'LOGIC_OR', 'LOGIC_XOR', 'LOGIC_NOT'],
    subCircuitId: 'logic-unit-4bit',
  },
  {
    id: 'shifter-4bit',
    kind: 'block',
    label: 'Shifter',
    delayTicks: 2,
    inputs: ['A_BUS'],
    outputs: ['SHIFT_L', 'SHIFT_R'],
    subCircuitId: 'logic-unit-4bit',
  },
  {
    id: 'mux-8to1',
    kind: 'mux',
    label: '8:1 Mux',
    delayTicks: 2,
    inputs: [
      'OP',
      'ADD_SUM',
      'LOGIC_AND',
      'LOGIC_OR',
      'LOGIC_XOR',
      'LOGIC_NOT',
      'SHIFT_L',
      'SHIFT_R',
    ],
    outputs: ['ALU_OUT'],
    subCircuitId: 'mux-8to1',
  },
  {
    id: 'flag-cv',
    kind: 'block',
    label: 'Flag C/V',
    delayTicks: 2,
    inputs: ['OP', 'C3', 'C4', 'A_BUS'],
    outputs: ['FLAG_C_RAW', 'FLAG_V_RAW'],
    subCircuitId: 'flag-unit',
  },
  {
    id: 'flag-zn',
    kind: 'block',
    label: 'Flag Z/N',
    delayTicks: 2,
    inputs: ['OP', 'ALU_OUT'],
    outputs: ['FLAG_Z_RAW', 'FLAG_N_RAW'],
    subCircuitId: 'flag-unit',
  },
  {
    id: 'reg-a',
    kind: 'register',
    label: 'Reg A',
    delayTicks: 1,
    inputs: ['A', 'CLK', 'RST'],
    outputs: ['A_REG'],
    subCircuitId: 'reg-4bit',
  },
  {
    id: 'reg-b',
    kind: 'register',
    label: 'Reg B',
    delayTicks: 1,
    inputs: ['B', 'CLK', 'RST'],
    outputs: ['B_REG'],
    subCircuitId: 'reg-4bit',
  },
  {
    id: 'reg-res',
    kind: 'register',
    label: 'Output Reg',
    delayTicks: 1,
    inputs: ['ALU_OUT', 'CLK', 'RST'],
    outputs: ['RES_REG'],
    subCircuitId: 'reg-4bit',
  },
  {
    id: 'reg-flag',
    kind: 'register',
    label: 'Flag Reg',
    delayTicks: 1,
    inputs: ['FLAG_Z_RAW', 'FLAG_C_RAW', 'FLAG_N_RAW', 'FLAG_V_RAW', 'CLK', 'RST'],
    outputs: ['FLAG_REG'],
    subCircuitId: 'reg-4bit',
  },
  {
    id: 'flag-aliases',
    kind: 'block',
    label: 'Flag Fanout',
    delayTicks: 0,
    inputs: ['FLAG_REG'],
    outputs: ['FLAGS', 'FLAG_C', 'FLAG_Z'],
  },
];

const SYSTEM_LAYOUT: CircuitLayout = {
  viewBox: { w: 1200, h: 680 },
  slots: {
    'in-a': { x: 40, y: 48, w: 196, h: 72 },
    'in-b': { x: 40, y: 140, w: 196, h: 72 },
    'in-op': { x: 40, y: 232, w: 196, h: 64 },
    'in-mode': { x: 40, y: 316, w: 196, h: 56 },
    'in-clk': { x: 40, y: 392, w: 196, h: 56 },
    'in-rst': { x: 40, y: 468, w: 196, h: 56 },
    'out-res': { x: 976, y: 48, w: 184, h: 80 },
    'out-res-bits': { x: 976, y: 148, w: 184, h: 72 },
    'out-raw': { x: 976, y: 240, w: 184, h: 72 },
    'out-flags': { x: 976, y: 336, w: 184, h: 76 },
    'out-carry': { x: 976, y: 432, w: 184, h: 60 },
    'out-zero': { x: 976, y: 512, w: 184, h: 60 },
    'out-a-mon': { x: 296, y: 588, w: 140, h: 60 },
    'out-b-mon': { x: 500, y: 588, w: 140, h: 60 },
  },
  nodes: {
    'reg-a': { x: 296, y: 48, w: 140, h: 72 },
    'reg-b': { x: 296, y: 140, w: 140, h: 72 },
    'alu-core': { x: 500, y: 48, w: 236, h: 272 },
    'adder-4bit': { x: 518, y: 92, w: 200, h: 64 },
    'logic-unit-4bit': { x: 518, y: 170, w: 200, h: 64 },
    'mux-8to1': { x: 518, y: 248, w: 200, h: 64 },
    'flag-unit': { x: 500, y: 360, w: 236, h: 104 },
    'reg-res': { x: 800, y: 48, w: 120, h: 112 },
    'reg-flag': { x: 800, y: 360, w: 120, h: 104 },
  },
  wires: [
    {
      netId: 'A',
      points: [
        { x: 236, y: 84 },
        { x: 296, y: 84 },
      ],
    },
    {
      netId: 'B',
      points: [
        { x: 236, y: 176 },
        { x: 296, y: 176 },
      ],
    },
    {
      netId: 'A_BUS',
      points: [
        { x: 436, y: 84 },
        { x: 500, y: 84 },
      ],
    },
    {
      netId: 'B_BUS',
      points: [
        { x: 436, y: 176 },
        { x: 500, y: 176 },
      ],
    },
    {
      netId: 'A_BUS',
      points: [
        { x: 452, y: 84 },
        { x: 452, y: 618 },
        { x: 436, y: 618 },
      ],
    },
    {
      netId: 'B_BUS',
      points: [
        { x: 468, y: 176 },
        { x: 468, y: 618 },
        { x: 500, y: 618 },
      ],
    },
    {
      netId: 'OP',
      points: [
        { x: 236, y: 264 },
        { x: 484, y: 264 },
        { x: 500, y: 264 },
      ],
    },
    {
      netId: 'OP',
      points: [
        { x: 484, y: 264 },
        { x: 484, y: 392 },
        { x: 500, y: 392 },
      ],
    },
    {
      netId: 'REG_MODE',
      points: [
        { x: 236, y: 344 },
        { x: 256, y: 344 },
        { x: 256, y: 106 },
        { x: 296, y: 106 },
      ],
    },
    {
      netId: 'REG_MODE',
      points: [
        { x: 256, y: 198 },
        { x: 296, y: 198 },
      ],
    },
    {
      netId: 'CLK',
      points: [
        { x: 236, y: 420 },
        { x: 268, y: 420 },
        { x: 268, y: 520 },
        { x: 772, y: 520 },
        { x: 772, y: 132 },
        { x: 800, y: 132 },
      ],
    },
    {
      netId: 'CLK',
      points: [
        { x: 350, y: 520 },
        { x: 350, y: 212 },
      ],
    },
    {
      netId: 'CLK',
      points: [
        { x: 772, y: 432 },
        { x: 800, y: 432 },
      ],
    },
    {
      netId: 'RST',
      points: [
        { x: 236, y: 496 },
        { x: 280, y: 496 },
        { x: 280, y: 544 },
        { x: 786, y: 544 },
        { x: 786, y: 148 },
        { x: 800, y: 148 },
      ],
    },
    {
      netId: 'RST',
      points: [
        { x: 384, y: 544 },
        { x: 384, y: 212 },
      ],
    },
    {
      netId: 'RST',
      points: [
        { x: 786, y: 448 },
        { x: 800, y: 448 },
      ],
    },
    {
      netId: 'ALU_OUT',
      points: [
        { x: 576, y: 320 },
        { x: 576, y: 360 },
      ],
    },
    {
      netId: 'C3',
      points: [
        { x: 624, y: 320 },
        { x: 624, y: 360 },
      ],
    },
    {
      netId: 'C4',
      points: [
        { x: 644, y: 320 },
        { x: 644, y: 360 },
      ],
    },
    {
      netId: 'ALU_OUT',
      points: [
        { x: 736, y: 276 },
        { x: 976, y: 276 },
      ],
    },
    {
      netId: 'ALU_OUT',
      points: [
        { x: 754, y: 276 },
        { x: 754, y: 104 },
        { x: 800, y: 104 },
      ],
    },
    {
      netId: 'FLAG_Z_RAW',
      points: [
        { x: 736, y: 382 },
        { x: 800, y: 382 },
      ],
    },
    {
      netId: 'FLAG_C_RAW',
      points: [
        { x: 736, y: 398 },
        { x: 800, y: 398 },
      ],
    },
    {
      netId: 'FLAG_N_RAW',
      points: [
        { x: 736, y: 414 },
        { x: 800, y: 414 },
      ],
    },
    {
      netId: 'FLAG_V_RAW',
      points: [
        { x: 736, y: 430 },
        { x: 800, y: 430 },
      ],
    },
    {
      netId: 'RES_REG',
      points: [
        { x: 920, y: 88 },
        { x: 976, y: 88 },
      ],
    },
    {
      netId: 'RES_REG',
      points: [
        { x: 948, y: 88 },
        { x: 948, y: 184 },
        { x: 976, y: 184 },
      ],
    },
    {
      netId: 'FLAGS',
      points: [
        { x: 920, y: 374 },
        { x: 976, y: 374 },
      ],
    },
    {
      netId: 'FLAG_C',
      points: [
        { x: 944, y: 374 },
        { x: 944, y: 462 },
        { x: 976, y: 462 },
      ],
    },
    {
      netId: 'FLAG_Z',
      points: [
        { x: 956, y: 374 },
        { x: 956, y: 542 },
        { x: 976, y: 542 },
      ],
    },
  ],
};

const SCHEMATIC_LAYOUT: CircuitLayout = {
  viewBox: { w: 1200, h: 660 },
  slots: {},
  nodes: {
    'reg-a': { x: 160, y: 90, w: 150, h: 84 },
    'reg-b': { x: 160, y: 210, w: 150, h: 84 },
    'bypass-mux-a': { x: 340, y: 90, w: 80, h: 84 },
    'bypass-mux-b': { x: 340, y: 210, w: 80, h: 84 },
    'adder-4bit': { x: 470, y: 64, w: 200, h: 110 },
    'logic-unit-4bit': { x: 470, y: 200, w: 200, h: 110 },
    'shifter-4bit': { x: 470, y: 336, w: 200, h: 84 },
    'mux-8to1': { x: 730, y: 130, w: 140, h: 210 },
    'reg-res': { x: 940, y: 120, w: 120, h: 96 },
    'flag-unit': { x: 730, y: 410, w: 190, h: 110 },
    'reg-flag': { x: 950, y: 410, w: 120, h: 110 },
  },
  wires: [
    {
      netId: 'A',
      points: [
        { x: 60, y: 118 },
        { x: 160, y: 118 },
      ],
    },
    {
      netId: 'A_REG',
      points: [
        { x: 310, y: 132 },
        { x: 340, y: 132 },
      ],
    },
    {
      netId: 'B',
      points: [
        { x: 60, y: 238 },
        { x: 160, y: 238 },
      ],
    },
    {
      netId: 'B_REG',
      points: [
        { x: 310, y: 252 },
        { x: 340, y: 252 },
      ],
    },
    {
      netId: 'A_BUS',
      points: [
        { x: 420, y: 132 },
        { x: 470, y: 132 },
      ],
    },
    {
      netId: 'B_BUS',
      points: [
        { x: 420, y: 252 },
        { x: 470, y: 252 },
      ],
    },
    {
      netId: 'ADD_SUM',
      points: [
        { x: 670, y: 119 },
        { x: 700, y: 119 },
        { x: 700, y: 160 },
        { x: 730, y: 160 },
      ],
    },
    {
      netId: 'LOGIC_AND',
      points: [
        { x: 670, y: 220 },
        { x: 730, y: 220 },
      ],
    },
    {
      netId: 'LOGIC_OR',
      points: [
        { x: 670, y: 244 },
        { x: 730, y: 244 },
      ],
    },
    {
      netId: 'LOGIC_XOR',
      points: [
        { x: 670, y: 268 },
        { x: 730, y: 268 },
      ],
    },
    {
      netId: 'LOGIC_NOT',
      points: [
        { x: 670, y: 292 },
        { x: 730, y: 292 },
      ],
    },
    {
      netId: 'SHIFT_L',
      points: [
        { x: 670, y: 360 },
        { x: 700, y: 360 },
        { x: 700, y: 312 },
        { x: 730, y: 312 },
      ],
    },
    {
      netId: 'SHIFT_R',
      points: [
        { x: 670, y: 392 },
        { x: 712, y: 392 },
        { x: 712, y: 328 },
        { x: 730, y: 328 },
      ],
    },
    {
      netId: 'ALU_OUT',
      points: [
        { x: 870, y: 168 },
        { x: 940, y: 168 },
      ],
    },
    {
      netId: 'ALU_OUT',
      points: [
        { x: 900, y: 168 },
        { x: 900, y: 382 },
        { x: 710, y: 382 },
        { x: 710, y: 446 },
        { x: 730, y: 446 },
      ],
    },
    {
      netId: 'RES_REG',
      points: [
        { x: 1060, y: 168 },
        { x: 1140, y: 168 },
      ],
    },
    {
      netId: 'FLAG_REG',
      points: [
        { x: 920, y: 465 },
        { x: 950, y: 465 },
      ],
    },
    {
      netId: 'FLAGS',
      points: [
        { x: 1070, y: 465 },
        { x: 1140, y: 465 },
      ],
    },
  ],
};

const SUB_CIRCUITS: readonly SubCircuitDef[] = [
  {
    id: 'adder-4bit',
    name: '4-Bit Ripple-Carry Adder',
    nets: [
      net('A_BUS', 4, 'input', '0011'),
      net('B_BUS', 4, 'input', '0100'),
      net('SUB_EN', 1, 'control', '0'),
      net('B_EFF', 4, 'internal', '0100'),
      net('C0', 1, 'internal', '0'),
      net('C1', 1, 'internal', '0'),
      net('C2', 1, 'internal', '0'),
      net('C3', 1, 'internal', '0'),
      net('C4', 1, 'output', '0'),
      net('S0', 1, 'internal', '1'),
      net('S1', 1, 'internal', '1'),
      net('S2', 1, 'internal', '1'),
      net('S3', 1, 'internal', '0'),
      net('ADD_SUM', 4, 'output', '0111'),
    ],
    nodes: [
      ...[0, 1, 2, 3].map((i): NodeDef => ({
        id: `sub-xor-${i}`,
        kind: 'gate',
        label: `XOR ${i}`,
        delayTicks: 0,
        inputs: ['B_BUS', 'SUB_EN'],
        outputs: ['B_EFF'],
      })),
      ...[0, 1, 2, 3].map((i): NodeDef => ({
        id: `fa-${i}`,
        kind: 'block',
        label: `FA${i}`,
        delayTicks: 2,
        inputs: ['A_BUS', 'B_EFF', `C${i}`],
        outputs: [`S${i}`, `C${i + 1}`],
      })),
    ],
    layout: {
      viewBox: { w: 1120, h: 580 },
      slots: {},
      nodes: {
        'sub-xor-0': { x: 96, y: 80, w: 80, h: 72 },
        'sub-xor-1': { x: 96, y: 192, w: 80, h: 72 },
        'sub-xor-2': { x: 96, y: 304, w: 80, h: 72 },
        'sub-xor-3': { x: 96, y: 416, w: 80, h: 72 },
        'fa-0': { x: 250, y: 140, w: 150, h: 240 },
        'fa-1': { x: 450, y: 140, w: 150, h: 240 },
        'fa-2': { x: 650, y: 140, w: 150, h: 240 },
        'fa-3': { x: 850, y: 140, w: 150, h: 240 },
      },
      wires: [
        {
          netId: 'C1',
          points: [
            { x: 400, y: 260 },
            { x: 450, y: 260 },
          ],
        },
        {
          netId: 'C2',
          points: [
            { x: 600, y: 260 },
            { x: 650, y: 260 },
          ],
        },
        {
          netId: 'C3',
          points: [
            { x: 800, y: 260 },
            { x: 850, y: 260 },
          ],
        },
        {
          netId: 'C4',
          points: [
            { x: 1000, y: 260 },
            { x: 1070, y: 260 },
          ],
        },
      ],
    },
  },
  {
    id: 'logic-unit-4bit',
    name: '4-Bit Logic & Shift Unit',
    nets: [
      net('A_BUS', 4, 'input', '0011'),
      net('B_BUS', 4, 'input', '0100'),
      net('LOGIC_AND', 4, 'output', '0000'),
      net('LOGIC_OR', 4, 'output', '0111'),
      net('LOGIC_XOR', 4, 'output', '0111'),
      net('LOGIC_NOT', 4, 'output', '1100'),
      net('SHIFT_L', 4, 'output', '0110'),
      net('SHIFT_R', 4, 'output', '0001'),
    ],
    nodes: [
      ...[0, 1, 2, 3].flatMap((i): NodeDef[] => [
        {
          id: `lu-not-${i}`,
          kind: 'gate',
          label: `NOT ${i}`,
          delayTicks: 1,
          inputs: ['A_BUS'],
          outputs: ['LOGIC_NOT'],
          cmosGateType: 'NOT',
        },
        {
          id: `lu-and-nand-${i}`,
          kind: 'gate',
          label: `NAND ${i}`,
          delayTicks: 1,
          inputs: ['A_BUS', 'B_BUS'],
          outputs: ['LOGIC_AND'],
          cmosGateType: 'NAND2',
        },
        {
          id: `lu-and-inv-${i}`,
          kind: 'gate',
          label: `INV ${i}`,
          delayTicks: 1,
          inputs: ['LOGIC_AND'],
          outputs: ['LOGIC_AND'],
          cmosGateType: 'NOT',
        },
        {
          id: `lu-or-nor-${i}`,
          kind: 'gate',
          label: `NOR ${i}`,
          delayTicks: 1,
          inputs: ['A_BUS', 'B_BUS'],
          outputs: ['LOGIC_OR'],
          cmosGateType: 'NOR2',
        },
        {
          id: `lu-or-inv-${i}`,
          kind: 'gate',
          label: `INV ${i}`,
          delayTicks: 1,
          inputs: ['LOGIC_OR'],
          outputs: ['LOGIC_OR'],
          cmosGateType: 'NOT',
        },
        {
          id: `lu-xor-n1-${i}`,
          kind: 'gate',
          label: `XN1 ${i}`,
          delayTicks: 1,
          inputs: ['A_BUS', 'B_BUS'],
          outputs: ['LOGIC_XOR'],
          cmosGateType: 'NAND2',
        },
      ]),
      {
        id: 'lu-shl-wire',
        kind: 'block',
        label: 'SHL Wire',
        delayTicks: 0,
        inputs: ['A_BUS'],
        outputs: ['SHIFT_L'],
      },
      {
        id: 'lu-shr-wire',
        kind: 'block',
        label: 'SHR Wire',
        delayTicks: 0,
        inputs: ['A_BUS'],
        outputs: ['SHIFT_R'],
      },
    ],
    layout: {
      viewBox: { w: 1100, h: 620 },
      slots: {},
      nodes: {
        'lu-shl-wire': { x: 180, y: 540, w: 280, h: 52 },
        'lu-shr-wire': { x: 600, y: 540, w: 280, h: 52 },
      },
      wires: [],
    },
  },
  {
    id: 'mux-8to1',
    name: '8:1 Output Multiplexer',
    nets: [
      net('OP', 3, 'control', '000'),
      net('ADD_SUM', 4, 'input', '0111'),
      net('LOGIC_AND', 4, 'input', '0000'),
      net('LOGIC_OR', 4, 'input', '0111'),
      net('LOGIC_XOR', 4, 'input', '0111'),
      net('LOGIC_NOT', 4, 'input', '1100'),
      net('SHIFT_L', 4, 'input', '0110'),
      net('SHIFT_R', 4, 'input', '0001'),
      net('ALU_OUT', 4, 'output', '0111'),
    ],
    nodes: [
      {
        id: 'mux-inv-s0',
        kind: 'gate',
        label: 'INV S0',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['ALU_OUT'],
        cmosGateType: 'NOT',
      },
      {
        id: 'mux-inv-s1',
        kind: 'gate',
        label: 'INV S1',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['ALU_OUT'],
        cmosGateType: 'NOT',
      },
      {
        id: 'mux-inv-s2',
        kind: 'gate',
        label: 'INV S2',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['ALU_OUT'],
        cmosGateType: 'NOT',
      },
      {
        id: 'mux-s1-0',
        kind: 'mux',
        label: 'ADD / SUB',
        delayTicks: 1,
        inputs: ['ADD_SUM', 'OP'],
        outputs: ['ALU_OUT'],
      },
      {
        id: 'mux-s1-1',
        kind: 'mux',
        label: 'AND / OR',
        delayTicks: 1,
        inputs: ['LOGIC_AND', 'LOGIC_OR', 'OP'],
        outputs: ['ALU_OUT'],
      },
      {
        id: 'mux-s1-2',
        kind: 'mux',
        label: 'XOR / NOT',
        delayTicks: 1,
        inputs: ['LOGIC_XOR', 'LOGIC_NOT', 'OP'],
        outputs: ['ALU_OUT'],
      },
      {
        id: 'mux-s1-3',
        kind: 'mux',
        label: 'SHL / SHR',
        delayTicks: 1,
        inputs: ['SHIFT_L', 'SHIFT_R', 'OP'],
        outputs: ['ALU_OUT'],
      },
      {
        id: 'mux-s2-0',
        kind: 'mux',
        label: 'Stage 2A',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['ALU_OUT'],
      },
      {
        id: 'mux-s2-1',
        kind: 'mux',
        label: 'Stage 2B',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['ALU_OUT'],
      },
      {
        id: 'mux-s3-0',
        kind: 'mux',
        label: 'Stage 3',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['ALU_OUT'],
      },
    ],
    layout: {
      viewBox: { w: 1160, h: 620 },
      slots: {},
      nodes: {
        'mux-s1-0': { x: 240, y: 70, w: 160, h: 88 },
        'mux-s1-1': { x: 240, y: 200, w: 160, h: 88 },
        'mux-s1-2': { x: 240, y: 330, w: 160, h: 88 },
        'mux-s1-3': { x: 240, y: 460, w: 160, h: 88 },
        'mux-s2-0': { x: 500, y: 135, w: 160, h: 88 },
        'mux-s2-1': { x: 500, y: 395, w: 160, h: 88 },
        'mux-s3-0': { x: 760, y: 265, w: 160, h: 88 },
      },
      wires: [],
    },
  },
  {
    id: 'flag-unit',
    name: 'Status Flag Unit',
    nets: [
      net('OP', 3, 'control', '000'),
      net('ALU_OUT', 4, 'input', '0111'),
      net('A_BUS', 4, 'input', '0011'),
      net('C3', 1, 'input', '0'),
      net('C4', 1, 'input', '0'),
      net('FLAG_Z_RAW', 1, 'output', '0'),
      net('FLAG_C_RAW', 1, 'output', '0'),
      net('FLAG_N_RAW', 1, 'output', '0'),
      net('FLAG_V_RAW', 1, 'output', '0'),
    ],
    nodes: [
      {
        id: 'flg-z-nor-lo',
        kind: 'gate',
        label: 'NOR LO',
        delayTicks: 1,
        inputs: ['ALU_OUT'],
        outputs: ['FLAG_Z_RAW'],
        cmosGateType: 'NOR2',
      },
      {
        id: 'flg-z-nor-hi',
        kind: 'gate',
        label: 'NOR HI',
        delayTicks: 1,
        inputs: ['ALU_OUT'],
        outputs: ['FLAG_Z_RAW'],
        cmosGateType: 'NOR2',
      },
      {
        id: 'flg-z-and-nand',
        kind: 'gate',
        label: 'Z NAND',
        delayTicks: 1,
        inputs: ['ALU_OUT'],
        outputs: ['FLAG_Z_RAW'],
        cmosGateType: 'NAND2',
      },
      {
        id: 'flg-z-and-inv',
        kind: 'gate',
        label: 'Z INV',
        delayTicks: 1,
        inputs: ['ALU_OUT'],
        outputs: ['FLAG_Z_RAW'],
        cmosGateType: 'NOT',
      },
      {
        id: 'flg-c-mux',
        kind: 'mux',
        label: 'C Mux',
        delayTicks: 2,
        inputs: ['OP', 'C4', 'A_BUS'],
        outputs: ['FLAG_C_RAW'],
      },
      {
        id: 'flg-n-buf',
        kind: 'block',
        label: 'Sign Tap',
        delayTicks: 0,
        inputs: ['ALU_OUT'],
        outputs: ['FLAG_N_RAW'],
      },
      {
        id: 'flg-v-is-arith',
        kind: 'gate',
        label: 'Arith NOR',
        delayTicks: 1,
        inputs: ['OP'],
        outputs: ['FLAG_V_RAW'],
        cmosGateType: 'NOR2',
      },
    ],
    layout: {
      viewBox: { w: 1080, h: 560 },
      slots: {},
      nodes: {
        'flg-z-nor-lo': { x: 220, y: 64, w: 120, h: 52 },
        'flg-z-nor-hi': { x: 220, y: 124, w: 120, h: 52 },
        'flg-z-and-nand': { x: 420, y: 94, w: 120, h: 52 },
        'flg-z-and-inv': { x: 600, y: 94, w: 120, h: 52 },
        'flg-c-mux': { x: 420, y: 220, w: 180, h: 80 },
        'flg-n-buf': { x: 420, y: 350, w: 180, h: 52 },
        'flg-v-is-arith': { x: 420, y: 452, w: 140, h: 52 },
      },
      wires: [],
    },
  },
  {
    id: 'reg-4bit',
    name: '4-Bit Edge-Triggered Register',
    nets: [
      net('D', 4, 'input', '0000'),
      net('CLK', 1, 'clock', '0'),
      net('RST', 1, 'reset', '0'),
      net('RST_N', 1, 'internal', '1'),
      net('Q', 4, 'output', 'XXXX'),
    ],
    nodes: [
      {
        id: 'rst-inv',
        kind: 'gate',
        label: 'RST INV',
        delayTicks: 1,
        inputs: ['RST'],
        outputs: ['RST_N'],
        cmosGateType: 'NOT',
      },
      ...[0, 1, 2, 3].map((i): NodeDef => ({
        id: `dff-${i}`,
        kind: 'register',
        label: `DFF${i}`,
        delayTicks: 1,
        inputs: ['D', 'CLK', 'RST'],
        outputs: ['Q'],
      })),
    ],
    layout: {
      viewBox: { w: 1080, h: 560 },
      slots: {},
      nodes: {
        'rst-inv': { x: 180, y: 460, w: 110, h: 52 },
        'dff-3': { x: 400, y: 64, w: 280, h: 84 },
        'dff-2': { x: 400, y: 180, w: 280, h: 84 },
        'dff-1': { x: 400, y: 296, w: 280, h: 84 },
        'dff-0': { x: 400, y: 412, w: 280, h: 84 },
      },
      wires: [],
    },
  },
];

export const alu4BitDatapathDef: CircuitDataDef = {
  id: 'alu-4bit-datapath',
  name: '4-bit ALU & Register Datapath',
  tagline:
    'Trace binary signals from inputs through arithmetic, logic, mux, flags, and registers.',
  level: 'starter',
  bitWidth: 4,
  learningGoals: [
    'Observe discrete propagation ticks and ripple carry across FA0..FA3',
    'Separate combinational ALU outputs from clock-edge registered outputs',
    'Inspect Carry (C) vs Signed Overflow (V) in 4-bit two’s complement',
    'Zoom from System blocks to gates down to switch-level CMOS transistors',
  ],
  registerIds: ['A_REG', 'B_REG', 'RES_REG', 'FLAG_REG'],
  defaultTimingChannels: ['CLK', 'A_BUS', 'B_BUS', 'ALU_OUT', 'RES_REG', 'FLAG_C'],
  nets: TOP_NETS,
  nodes: TOP_NODES,
  slots: [
    {
      id: 'in-a',
      direction: 'input',
      width: 4,
      netId: 'A',
      defaultDevice: 'dip-bank-4',
      allowedDevices: ['toggle-bank', 'dip-bank-4', 'hex-keypad', 'const-rail'],
    },
    {
      id: 'in-b',
      direction: 'input',
      width: 4,
      netId: 'B',
      defaultDevice: 'dip-bank-4',
      allowedDevices: ['toggle-bank', 'dip-bank-4', 'hex-keypad', 'const-rail'],
    },
    {
      id: 'in-op',
      direction: 'input',
      width: 3,
      netId: 'OP',
      defaultDevice: 'toggle-bank',
      allowedDevices: ['toggle-bank', 'const-rail'],
    },
    {
      id: 'in-clk',
      direction: 'input',
      width: 1,
      netId: 'CLK',
      defaultDevice: 'clock-gen',
      allowedDevices: ['clock-gen', 'push-button', 'toggle-switch'],
    },
    {
      id: 'in-rst',
      direction: 'input',
      width: 1,
      netId: 'RST',
      defaultDevice: 'push-button',
      allowedDevices: ['push-button', 'toggle-switch', 'const-rail'],
    },
    {
      id: 'in-mode',
      direction: 'input',
      width: 1,
      netId: 'REG_MODE',
      defaultDevice: 'toggle-switch',
      allowedDevices: ['toggle-switch', 'const-rail'],
    },
    {
      id: 'out-res',
      direction: 'output',
      width: 4,
      netId: 'RES_REG',
      defaultDevice: 'seven-seg-hex',
      allowedDevices: [
        'led-bank',
        'led-bar',
        'seven-seg-hex',
        'value-readout',
        'timing-tap',
      ],
    },
    {
      id: 'out-res-bits',
      direction: 'output',
      width: 4,
      netId: 'RES_REG',
      defaultDevice: 'led-bank',
      allowedDevices: [
        'led-bank',
        'led-bar',
        'seven-seg-hex',
        'value-readout',
        'timing-tap',
      ],
    },
    {
      id: 'out-raw',
      direction: 'output',
      width: 4,
      netId: 'ALU_OUT',
      defaultDevice: 'value-readout',
      allowedDevices: [
        'led-bank',
        'led-bar',
        'seven-seg-hex',
        'value-readout',
        'timing-tap',
      ],
    },
    {
      id: 'out-flags',
      direction: 'output',
      width: 4,
      netId: 'FLAGS',
      defaultDevice: 'flag-lamps',
      allowedDevices: ['flag-lamps', 'led-bank', 'value-readout', 'timing-tap'],
    },
    {
      id: 'out-carry',
      direction: 'output',
      width: 1,
      netId: 'FLAG_C',
      defaultDevice: 'led-discrete',
      allowedDevices: ['led-discrete', 'buzzer-ind', 'logic-probe-pill', 'timing-tap'],
    },
    {
      id: 'out-zero',
      direction: 'output',
      width: 1,
      netId: 'FLAG_Z',
      defaultDevice: 'led-discrete',
      allowedDevices: ['led-discrete', 'buzzer-ind', 'logic-probe-pill', 'timing-tap'],
    },
    {
      id: 'out-a-mon',
      direction: 'output',
      width: 4,
      netId: 'A_BUS',
      defaultDevice: 'led-bar',
      allowedDevices: [
        'led-bank',
        'led-bar',
        'seven-seg-hex',
        'value-readout',
        'timing-tap',
      ],
    },
    {
      id: 'out-b-mon',
      direction: 'output',
      width: 4,
      netId: 'B_BUS',
      defaultDevice: 'led-bar',
      allowedDevices: [
        'led-bank',
        'led-bar',
        'seven-seg-hex',
        'value-readout',
        'timing-tap',
      ],
    },
  ],
  subCircuits: SUB_CIRCUITS,
  layouts: {
    system: SYSTEM_LAYOUT,
    schematic: SCHEMATIC_LAYOUT,
  },
  presets: [
    {
      id: 'default-add',
      label: 'ADD 3 + 4',
      inputs: { A: '0011', B: '0100', OP: '000', REG_MODE: '0' },
    },
    {
      id: 'carry-ripple',
      label: 'Ripple 15 + 1',
      inputs: { A: '1111', B: '0001', OP: '000', REG_MODE: '0' },
    },
    {
      id: 'signed-overflow',
      label: 'Overflow +7 + +1',
      inputs: { A: '0111', B: '0001', OP: '000', REG_MODE: '0' },
    },
    {
      id: 'sub-borrow',
      label: 'SUB 3 − 5',
      inputs: { A: '0011', B: '0101', OP: '001', REG_MODE: '0' },
    },
    {
      id: 'bitwise-xor',
      label: 'XOR 1100 ^ 1010',
      inputs: { A: '1100', B: '1010', OP: '100', REG_MODE: '0' },
    },
    {
      id: 'unknown-and',
      label: 'AND 1X10 & 0101',
      inputs: { A: '1X10', B: '0101', OP: '010', REG_MODE: '0' },
    },
    {
      id: 'controlling-and',
      label: 'Mask 1X10 & 0001',
      inputs: { A: '1X10', B: '0001', OP: '010', REG_MODE: '0' },
    },
  ],
};

function makeFaEvaluator(bitIndex: number): NodeEvaluator {
  const sumId = `S${bitIndex}`;
  const cinId = `C${bitIndex}`;
  const coutId = `C${bitIndex + 1}`;
  return ({ snapshot }) => {
    const res = evaluateFullAdder(
      readBit(snapshot, 'A_BUS', bitIndex),
      readBit(snapshot, 'B_EFF', bitIndex),
      readBit(snapshot, cinId),
    );
    return {
      [sumId]: freezeVector([res.sum]),
      [coutId]: freezeVector([res.cout]),
    };
  };
}

const EVALUATORS: Readonly<Record<string, NodeEvaluator>> = {
  'bypass-mux-a': ({ snapshot }) => {
    const mode = readBit(snapshot, 'REG_MODE');
    return {
      A_BUS: mode === 1 ? readNet(snapshot, 'A_REG') : readNet(snapshot, 'A'),
    };
  },
  'bypass-mux-b': ({ snapshot }) => {
    const mode = readBit(snapshot, 'REG_MODE');
    return {
      B_BUS: mode === 1 ? readNet(snapshot, 'B_REG') : readNet(snapshot, 'B'),
    };
  },
  'sub-ctrl': ({ snapshot }) => {
    const sub = evaluateSubCtrl(readNet(snapshot, 'OP'), readNet(snapshot, 'B_BUS'));
    return {
      SUB_EN: sub.subEn,
      C0: sub.c0,
      B_EFF: sub.bEff,
    };
  },
  fa0: makeFaEvaluator(0),
  fa1: makeFaEvaluator(1),
  fa2: makeFaEvaluator(2),
  fa3: makeFaEvaluator(3),
  'adder-4bit': ({ snapshot }) => {
    const add = evaluateAdder4Bit(
      readNet(snapshot, 'A_BUS'),
      readNet(snapshot, 'B_EFF'),
      readBit(snapshot, 'C0'),
    );
    return { ADD_SUM: add.sum };
  },
  'logic-unit-4bit': ({ snapshot }) => {
    const res = evaluateLogicUnit4Bit(
      readNet(snapshot, 'A_BUS'),
      readNet(snapshot, 'B_BUS'),
    );
    return {
      LOGIC_AND: res.and,
      LOGIC_OR: res.or,
      LOGIC_XOR: res.xor,
      LOGIC_NOT: res.not,
    };
  },
  'shifter-4bit': ({ snapshot }) => {
    const res = evaluateShifter4Bit(readNet(snapshot, 'A_BUS'));
    return {
      SHIFT_L: res.shl,
      SHIFT_R: res.shr,
    };
  },
  'mux-8to1': ({ snapshot }) => ({
    ALU_OUT: mux8Bus(
      [
        readNet(snapshot, 'ADD_SUM'),
        readNet(snapshot, 'ADD_SUM'),
        readNet(snapshot, 'LOGIC_AND'),
        readNet(snapshot, 'LOGIC_OR'),
        readNet(snapshot, 'LOGIC_XOR'),
        readNet(snapshot, 'LOGIC_NOT'),
        readNet(snapshot, 'SHIFT_L'),
        readNet(snapshot, 'SHIFT_R'),
      ],
      readNet(snapshot, 'OP'),
    ),
  }),
  'flag-cv': ({ snapshot }) => {
    const cv = evaluateFlagCV(
      readNet(snapshot, 'OP'),
      readBit(snapshot, 'C3'),
      readBit(snapshot, 'C4'),
      readNet(snapshot, 'A_BUS'),
    );
    return {
      FLAG_C_RAW: cv.cRaw,
      FLAG_V_RAW: cv.vRaw,
    };
  },
  'flag-zn': ({ snapshot }) => {
    const zn = evaluateFlagZN(readNet(snapshot, 'OP'), readNet(snapshot, 'ALU_OUT'));
    return {
      FLAG_Z_RAW: zn.zRaw,
      FLAG_N_RAW: zn.nRaw,
    };
  },
  'reg-a': ({ snapshot, prevRegisters, clockEdge }) => ({
    A_REG: evaluateRegister(
      readNet(snapshot, 'A'),
      prevRegisters['A_REG'] ?? readNet(snapshot, 'A_REG'),
      clockEdge,
      readBit(snapshot, 'RST'),
    ),
  }),
  'reg-b': ({ snapshot, prevRegisters, clockEdge }) => ({
    B_REG: evaluateRegister(
      readNet(snapshot, 'B'),
      prevRegisters['B_REG'] ?? readNet(snapshot, 'B_REG'),
      clockEdge,
      readBit(snapshot, 'RST'),
    ),
  }),
  'reg-res': ({ snapshot, prevRegisters, clockEdge }) => ({
    RES_REG: evaluateRegister(
      readNet(snapshot, 'ALU_OUT'),
      prevRegisters['RES_REG'] ?? readNet(snapshot, 'RES_REG'),
      clockEdge,
      readBit(snapshot, 'RST'),
    ),
  }),
  'reg-flag': ({ snapshot, prevRegisters, clockEdge }) => {
    const packed = packFlagReg(
      readBit(snapshot, 'FLAG_Z_RAW'),
      readBit(snapshot, 'FLAG_C_RAW'),
      readBit(snapshot, 'FLAG_N_RAW'),
      readBit(snapshot, 'FLAG_V_RAW'),
    );
    return {
      FLAG_REG: evaluateRegister(
        packed,
        prevRegisters['FLAG_REG'] ?? readNet(snapshot, 'FLAG_REG'),
        clockEdge,
        readBit(snapshot, 'RST'),
      ),
    };
  },
  'flag-aliases': ({ snapshot }) => {
    const unpacked = unpackFlagReg(readNet(snapshot, 'FLAG_REG'));
    return {
      FLAGS: unpacked.flags,
      FLAG_C: unpacked.flagC,
      FLAG_Z: unpacked.flagZ,
    };
  },
};

const BIT_DEPENDENCIES: Readonly<Record<string, BitDepResolver>> = {
  'flag-aliases': (outNetId, bitIndex) => {
    if (outNetId === 'FLAG_C') return [{ netId: 'FLAG_REG', bitIndex: 2 }];
    if (outNetId === 'FLAG_Z') return [{ netId: 'FLAG_REG', bitIndex: 3 }];
    return [{ netId: 'FLAG_REG', bitIndex }];
  },
  'reg-flag': (_outNetId, bitIndex) => {
    const map: Record<number, string> = {
      3: 'FLAG_Z_RAW',
      2: 'FLAG_C_RAW',
      1: 'FLAG_N_RAW',
      0: 'FLAG_V_RAW',
    };
    const raw = map[bitIndex];
    return [
      ...(raw ? [{ netId: raw, bitIndex: 0 }] : []),
      { netId: 'CLK', bitIndex: 0 },
      { netId: 'RST', bitIndex: 0 },
    ];
  },
  'flag-cv': (outNetId) => {
    if (outNetId === 'FLAG_C_RAW') {
      return [
        ...bitsOf('OP', 3),
        { netId: 'C4', bitIndex: 0 },
        { netId: 'A_BUS', bitIndex: 3 },
        { netId: 'A_BUS', bitIndex: 0 },
      ];
    }
    return [
      ...bitsOf('OP', 3),
      { netId: 'C3', bitIndex: 0 },
      { netId: 'C4', bitIndex: 0 },
    ];
  },
  'flag-zn': (outNetId) => {
    if (outNetId === 'FLAG_Z_RAW') {
      return [...bitsOf('OP', 3), ...bitsOf('ALU_OUT', 4)];
    }
    return [...bitsOf('OP', 3), { netId: 'ALU_OUT', bitIndex: 3 }];
  },
  'bypass-mux-a': (_outNetId, i) => [
    { netId: 'A', bitIndex: i },
    { netId: 'A_REG', bitIndex: i },
    { netId: 'REG_MODE', bitIndex: 0 },
  ],
  'bypass-mux-b': (_outNetId, i) => [
    { netId: 'B', bitIndex: i },
    { netId: 'B_REG', bitIndex: i },
    { netId: 'REG_MODE', bitIndex: 0 },
  ],
  'sub-ctrl': (outNetId, i) => {
    if (outNetId === 'B_EFF') {
      return [...bitsOf('OP', 3), { netId: 'B_BUS', bitIndex: i }];
    }
    return bitsOf('OP', 3);
  },
  fa0: () => [
    { netId: 'A_BUS', bitIndex: 0 },
    { netId: 'B_EFF', bitIndex: 0 },
    { netId: 'C0', bitIndex: 0 },
  ],
  fa1: () => [
    { netId: 'A_BUS', bitIndex: 1 },
    { netId: 'B_EFF', bitIndex: 1 },
    { netId: 'C1', bitIndex: 0 },
  ],
  fa2: () => [
    { netId: 'A_BUS', bitIndex: 2 },
    { netId: 'B_EFF', bitIndex: 2 },
    { netId: 'C2', bitIndex: 0 },
  ],
  fa3: () => [
    { netId: 'A_BUS', bitIndex: 3 },
    { netId: 'B_EFF', bitIndex: 3 },
    { netId: 'C3', bitIndex: 0 },
  ],
  'adder-4bit': (_outNetId, k) => [
    { netId: `S${k}`, bitIndex: 0 },
    { netId: `C${k}`, bitIndex: 0 },
  ],
  'logic-unit-4bit': (outNetId, i) =>
    outNetId === 'LOGIC_NOT'
      ? [{ netId: 'A_BUS', bitIndex: i }]
      : [
          { netId: 'A_BUS', bitIndex: i },
          { netId: 'B_BUS', bitIndex: i },
        ],
  'shifter-4bit': (outNetId, i) => {
    if (outNetId === 'SHIFT_L')
      return i === 0 ? [] : [{ netId: 'A_BUS', bitIndex: i - 1 }];
    return i === 3 ? [] : [{ netId: 'A_BUS', bitIndex: i + 1 }];
  },
  'mux-8to1': (_outNetId, i) => [
    ...bitsOf('OP', 3),
    { netId: 'ADD_SUM', bitIndex: i },
    { netId: 'LOGIC_AND', bitIndex: i },
    { netId: 'LOGIC_OR', bitIndex: i },
    { netId: 'LOGIC_XOR', bitIndex: i },
    { netId: 'LOGIC_NOT', bitIndex: i },
    { netId: 'SHIFT_L', bitIndex: i },
    { netId: 'SHIFT_R', bitIndex: i },
  ],
  'reg-a': (_outNetId, i) => [
    { netId: 'A', bitIndex: i },
    { netId: 'CLK', bitIndex: 0 },
    { netId: 'RST', bitIndex: 0 },
  ],
  'reg-b': (_outNetId, i) => [
    { netId: 'B', bitIndex: i },
    { netId: 'CLK', bitIndex: 0 },
    { netId: 'RST', bitIndex: 0 },
  ],
  'reg-res': (_outNetId, i) => [
    { netId: 'ALU_OUT', bitIndex: i },
    { netId: 'CLK', bitIndex: 0 },
    { netId: 'RST', bitIndex: 0 },
  ],
};

export const alu4BitDatapathEngine: CircuitEngineDef = {
  ...alu4BitDatapathDef,
  evaluators: EVALUATORS,
  bitDependencies: BIT_DEPENDENCIES,
};
