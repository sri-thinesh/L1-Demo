import type { WalkthroughDef } from '../schema';

export const wt01: WalkthroughDef = {
  id: 'wt-01',
  circuitId: 'alu-4bit-datapath',
  title: 'Your First Signal Journey (ADD 3 + 4)',
  goal: 'Follow a signal from input switches, through the ALU, across a rising clock edge, to the output displays.',
  preset: {
    A: '0011',
    B: '0100',
    OP: '000',
    REG_MODE: '0',
    RST: '0',
    CLK: '0',
  },
  steps: [
    {
      id: 'step-1',
      title: 'Combinational vs Registered',
      body: 'Raw ALU output already shows 7 while RES_REG stays unknown (XXXX) until a rising clock edge latches it.',
      view: 'system',
      zoomPath: [],
      highlightNets: ['A', 'B', 'ALU_OUT', 'RES_REG'],
      expectedOutputs: {
        ALU_OUT: '0111',
        RES_REG: 'XXXX',
      },
    },
    {
      id: 'step-2',
      title: 'Inside the 4-Bit Adder',
      body: 'For 3 + 4 every carry bit C1..C4 stays 0. Flip B[0] to 1 (3 + 5 = 8), reset ticks, and step 0 → 12 to watch carries ripple.',
      view: 'schematic',
      zoomPath: ['adder-4bit'],
      highlightNets: ['C1', 'C2', 'C3', 'C4', 'ADD_SUM'],
      expectedOutputs: {
        C1: '0',
        C2: '0',
        C3: '0',
        C4: '0',
        ADD_SUM: '0111',
      },
    },
    {
      id: 'step-3',
      title: 'Latch on Rising Edge',
      body: 'A rising clock edge captures 7 into RES_REG so both the 7-segment display (7) and LED bank (0111) show the latched result.',
      view: 'system',
      zoomPath: [],
      preset: {
        A: '0011',
        B: '0100',
        OP: '000',
        REG_MODE: '0',
        RST: '0',
        CLK: '0',
      },
      action: 'triggerClockRising',
      highlightNets: ['RES_REG', 'FLAGS'],
      expectedOutputs: {
        ALU_OUT: '0111',
        RES_REG: '0111',
        FLAGS: '0000',
      },
    },
  ],
};
