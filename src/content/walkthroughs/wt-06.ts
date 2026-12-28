import type { WalkthroughDef } from '../schema';

export const wt06: WalkthroughDef = {
  id: 'wt-06',
  circuitId: 'alu-4bit-datapath',
  title: 'Swapping I/O Devices on the Same Core',
  goal: 'Confirm that changing display modules alters representation without changing any simulated signal.',
  preset: {
    A: '1011',
    B: '0010',
    OP: '000',
    REG_MODE: '0',
    RST: '0',
    CLK: '0',
  },
  steps: [
    {
      id: 'step-1',
      title: '7-Segment Hex Output',
      body: 'RES_REG latches 1101 (13 unsigned / −3 signed), rendered as lowercase d on the 7-segment display.',
      view: 'system',
      zoomPath: [],
      action: 'triggerClockRising',
      slotDevices: {
        'out-res': 'seven-seg-hex',
      },
      expectedOutputs: {
        ALU_OUT: '1101',
        RES_REG: '1101',
        FLAGS: '0010',
      },
    },
    {
      id: 'step-2',
      title: 'Readout & Bar Graph',
      body: 'Swap out-res to value-readout to cycle all 5 formats, then swap to led-bar; RES_REG remains 1101.',
      view: 'system',
      zoomPath: [],
      slotDevices: {
        'out-res': 'value-readout',
      },
      expectedOutputs: {
        ALU_OUT: '1101',
        RES_REG: '1101',
      },
    },
    {
      id: 'step-3',
      title: 'Append a 7th Timing Tap',
      body: 'Swapping out-zero (FLAG_Z) to timing-tap appends a 7th waveform channel while leaving datapath values untouched.',
      view: 'system',
      zoomPath: [],
      slotDevices: {
        'out-res': 'led-bar',
        'out-zero': 'timing-tap',
      },
      openTimingStrip: true,
      timingChannels: ['CLK', 'A_BUS', 'B_BUS', 'ALU_OUT', 'RES_REG', 'FLAG_C', 'FLAG_Z'],
      expectedOutputs: {
        ALU_OUT: '1101',
        RES_REG: '1101',
        FLAG_Z: '0',
      },
    },
  ],
};
