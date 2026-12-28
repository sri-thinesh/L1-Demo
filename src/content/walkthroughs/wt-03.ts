import type { WalkthroughDef } from '../schema';

export const wt03: WalkthroughDef = {
  id: 'wt-03',
  circuitId: 'alu-4bit-datapath',
  title: 'Negative Numbers & Signed Overflow (+7 + +1)',
  goal: 'Separate unsigned Carry (C) from signed Overflow (V) in 4-bit two’s complement.',
  preset: {
    A: '0111',
    B: '0001',
    OP: '000',
    REG_MODE: '0',
    RST: '0',
    CLK: '0',
  },
  steps: [
    {
      id: 'step-1',
      title: 'Same Bits, Two Meanings',
      body: 'Hover out-res to read 1000 as unsigned 8 and signed −8 simultaneously.',
      view: 'system',
      zoomPath: [],
      action: 'triggerClockRising',
      highlightNets: ['RES_REG', 'FLAGS'],
      expectedOutputs: {
        ALU_OUT: '1000',
        RES_REG: '1000',
        FLAGS: '0011',
      },
    },
    {
      id: 'step-2',
      title: 'Overflow Without Carry',
      body: 'Unsigned math succeeded (C = 0), yet N = 1 and V = 1 (C3 XOR C4 = 1 ^ 0 = 1) flag signed overflow.',
      view: 'schematic',
      zoomPath: ['flag-unit'],
      highlightNets: ['FLAG_C_RAW', 'FLAG_N_RAW', 'FLAG_V_RAW'],
      expectedOutputs: {
        FLAG_C_RAW: '0',
        FLAG_N_RAW: '1',
        FLAG_V_RAW: '1',
      },
    },
    {
      id: 'step-3',
      title: 'Borrow in Subtraction (3 − 5)',
      body: 'Subtracting 5 from 3 yields 1110 (14 unsigned / −2 signed) with borrow C = 0, N = 1, V = 0, and changed wires highlighted.',
      view: 'system',
      zoomPath: [],
      preset: {
        A: '0011',
        B: '0101',
        OP: '001',
        REG_MODE: '0',
        RST: '0',
        CLK: '0',
      },
      action: 'triggerClockRising',
      diffEnabled: true,
      highlightNets: ['RES_REG', 'FLAGS'],
      expectedOutputs: {
        ALU_OUT: '1110',
        RES_REG: '1110',
        FLAGS: '0010',
      },
    },
  ],
};
