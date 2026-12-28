import type { WalkthroughDef } from '../schema';

export const wt04: WalkthroughDef = {
  id: 'wt-04',
  circuitId: 'alu-4bit-datapath',
  title: 'Inside a Gate — CMOS Transistor X-Ray',
  goal: 'Connect logic gates to complementary pMOS pull-up and nMOS pull-down transistor networks.',
  preset: {
    A: '1010',
    B: '1100',
    OP: '010',
    REG_MODE: '0',
    RST: '0',
    CLK: '0',
  },
  steps: [
    {
      id: 'step-1',
      title: 'CMOS Inverter (NOT)',
      body: 'Toggle input 0 ↔ 1 to watch pMOS pull up to VDD on 0 and nMOS pull down to GND on 1.',
      view: 'xray',
      zoomPath: ['NOT'],
      expectedOutputs: {
        ALU_OUT: '1000',
      },
    },
    {
      id: 'step-2',
      title: 'CMOS NAND2',
      body: 'Parallel pMOS sits on top and series nMOS on the bottom, so only (1, 1) completes the pull-down path to GND.',
      view: 'xray',
      zoomPath: ['NAND2'],
      expectedOutputs: {
        ALU_OUT: '1000',
      },
    },
    {
      id: 'step-3',
      title: 'CMOS NOR2',
      body: 'Series pMOS sits on top and parallel nMOS on the bottom, so only (0, 0) completes the pull-up path to VDD.',
      view: 'xray',
      zoomPath: ['NOR2'],
      expectedOutputs: {
        ALU_OUT: '1000',
      },
    },
  ],
};
