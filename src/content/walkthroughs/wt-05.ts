import type { WalkthroughDef } from '../schema';

export const wt05: WalkthroughDef = {
  id: 'wt-05',
  circuitId: 'alu-4bit-datapath',
  title: 'Causal Cone & Unknown (X) Propagation',
  goal: 'Trace upstream wiring from an output and observe how 0 masks X inside an AND gate.',
  preset: {
    A: '1X10',
    B: '0101',
    OP: '010',
    REG_MODE: '0',
    RST: '0',
    CLK: '0',
  },
  slotDevices: {
    'in-a': 'const-rail',
  },
  steps: [
    {
      id: 'step-1',
      title: 'Highlight Upstream Causal Cone',
      body: 'Only nets structurally wired into ALU_OUT[2] remain bright while unrelated paths dim to 22%.',
      view: 'schematic',
      zoomPath: [],
      selectedCausalNet: 'ALU_OUT:2',
      expectedOutputs: {
        ALU_OUT: '0X00',
      },
    },
    {
      id: 'step-2',
      title: 'Partial Unknown Flags',
      body: 'Bit 2 stays unknown (X & 1 = X), turning Z unknown while N stays known 0 because bit 3 is 0.',
      view: 'schematic',
      zoomPath: [],
      highlightNets: ['ALU_OUT', 'FLAG_Z_RAW', 'FLAG_N_RAW'],
      expectedOutputs: {
        ALU_OUT: '0X00',
        FLAG_Z_RAW: 'X',
        FLAG_N_RAW: '0',
      },
    },
    {
      id: 'step-3',
      title: 'Controlling Value Masks X',
      body: 'Setting B = 0001 feeds 0 into bit 2, collapsing 0 & X = 0 so ALU_OUT becomes 0000 and Z becomes 1.',
      view: 'schematic',
      zoomPath: [],
      preset: {
        A: '1X10',
        B: '0001',
        OP: '010',
        REG_MODE: '0',
        RST: '0',
        CLK: '0',
      },
      highlightNets: ['ALU_OUT', 'FLAG_Z_RAW', 'FLAG_N_RAW'],
      expectedOutputs: {
        ALU_OUT: '0000',
        FLAG_Z_RAW: '1',
        FLAG_N_RAW: '0',
      },
    },
  ],
};
