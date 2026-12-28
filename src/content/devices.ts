import { toHexString } from '../engine/core/format-bits';
import type { BitVector, SlotDef } from '../engine/core/types';
import type { DeviceDef } from './schema';

export const CLOCK_RATE_OPTIONS = [0.25, 0.5, 1, 2, 4] as const;
export type ClockRateHz = (typeof CLOCK_RATE_OPTIONS)[number];

export const VALUE_READOUT_FORMATS = [
  'hex',
  'unsigned',
  'signed',
  'binary',
  'three-state',
] as const;
export type ValueReadoutFormat = (typeof VALUE_READOUT_FORMATS)[number];

export type SevenSegSegment = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

export interface SevenSegMask {
  readonly glyph: string;
  readonly segments: readonly SevenSegSegment[];
}

export const DEVICES: readonly DeviceDef[] = Object.freeze([
  // Input devices (7)
  {
    id: 'toggle-switch',
    name: 'Toggle Switch',
    direction: 'input',
    minWidth: 1,
    maxWidth: 1,
    supportsUnknown: false,
    summary: 'Single-bit toggle between 0 and 1.',
  },
  {
    id: 'toggle-bank',
    name: 'Toggle Switch Bank',
    direction: 'input',
    minWidth: 2,
    maxWidth: 8,
    supportsUnknown: false,
    summary: 'Individual bit switches ordered MSB left to LSB right.',
  },
  {
    id: 'push-button',
    name: 'Push Button',
    direction: 'input',
    minWidth: 1,
    maxWidth: 1,
    supportsUnknown: false,
    summary: 'Momentary pulse button for reset or single clock cycles.',
  },
  {
    id: 'dip-bank-4',
    name: '4-bit switch bank',
    direction: 'input',
    minWidth: 4,
    maxWidth: 4,
    supportsUnknown: false,
    summary: 'Compact four-bit switch module with hex and decimal readout.',
  },
  {
    id: 'hex-keypad',
    name: 'Hex Keypad (0–F)',
    direction: 'input',
    minWidth: 4,
    maxWidth: 4,
    supportsUnknown: false,
    summary: '4x4 keypad that writes all four bits atomically.',
  },
  {
    id: 'clock-gen',
    name: 'Clock Generator',
    direction: 'input',
    minWidth: 1,
    maxWidth: 1,
    supportsUnknown: false,
    summary: 'Step edge, half-edge, or run clock from 0.25 Hz to 4 Hz.',
  },
  {
    id: 'const-rail',
    name: 'Constant Rail (0/1/X)',
    direction: 'input',
    minWidth: 1,
    maxWidth: 8,
    supportsUnknown: true,
    summary: 'Per-bit 3-state selector able to inject unknown X values.',
  },
  // Output devices (9)
  {
    id: 'led-discrete',
    name: 'Single LED',
    direction: 'output',
    minWidth: 1,
    maxWidth: 1,
    supportsUnknown: true,
    summary: 'Single indicator lamp for 0, 1, or unknown X.',
  },
  {
    id: 'led-bank',
    name: 'Discrete LED Bank',
    direction: 'output',
    minWidth: 2,
    maxWidth: 8,
    supportsUnknown: true,
    summary: 'Per-bit LED row; click any bit to highlight its causal cone.',
  },
  {
    id: 'led-bar',
    name: 'LED Bar Graph',
    direction: 'output',
    minWidth: 2,
    maxWidth: 8,
    supportsUnknown: true,
    summary: 'Compact segmented bar graph; click to inspect bus causal cone.',
  },
  {
    id: 'seven-seg-hex',
    name: '7-Segment Hex Display',
    direction: 'output',
    minWidth: 4,
    maxWidth: 4,
    supportsUnknown: true,
    summary: 'Classic 7-segment hex glyph display with unsigned and signed hover.',
  },
  {
    id: 'value-readout',
    name: 'Multi-Format Readout',
    direction: 'output',
    minWidth: 1,
    maxWidth: 8,
    supportsUnknown: true,
    summary: 'Cycles Hex, Unsigned, Signed, Binary, and 3-State formats.',
  },
  {
    id: 'flag-lamps',
    name: 'Status Flag Lamps',
    direction: 'output',
    minWidth: 4,
    maxWidth: 4,
    supportsUnknown: true,
    summary: 'Labeled Z, C, N, V status pills matching FLAG_REG[3:0].',
  },
  {
    id: 'logic-probe-pill',
    name: 'Logic Probe Pill',
    direction: 'output',
    minWidth: 1,
    maxWidth: 1,
    supportsUnknown: true,
    summary: 'Displays 0, 1, or X alongside the latest transition arrow.',
  },
  {
    id: 'buzzer-ind',
    name: 'Visual Buzzer Indicator',
    direction: 'output',
    minWidth: 1,
    maxWidth: 1,
    supportsUnknown: true,
    summary: 'Expanding pulse ring when high; audio muted by default.',
  },
  {
    id: 'timing-tap',
    name: 'Logic Analyzer Tap',
    direction: 'output',
    minWidth: 1,
    maxWidth: 8,
    supportsUnknown: true,
    summary: 'Toggles this net as a channel inside the timing strip.',
  },
]);

export type DeviceId = (typeof DEVICES)[number]['id'];

const DEVICE_MAP: ReadonlyMap<string, DeviceDef> = new Map(
  DEVICES.map((device) => [device.id, device]),
);

export function getDeviceDef(id: string): DeviceDef | undefined {
  return DEVICE_MAP.get(id);
}

export function listDeviceDefs(): readonly DeviceDef[] {
  return DEVICES;
}

export function listInputDevices(): readonly DeviceDef[] {
  return DEVICES.filter((d) => d.direction === 'input');
}

export function listOutputDevices(): readonly DeviceDef[] {
  return DEVICES.filter((d) => d.direction === 'output');
}

/** DEVICES.md Section 1 rule 1: direction, width bounds, and slot allow-list must match. */
export function isDeviceCompatibleWithSlot(
  device: DeviceDef,
  slot: Pick<SlotDef, 'direction' | 'width' | 'allowedDevices'>,
): boolean {
  return (
    device.direction === slot.direction &&
    slot.width >= device.minWidth &&
    slot.width <= device.maxWidth &&
    slot.allowedDevices.includes(device.id)
  );
}

export function getCompatibleDevicesForSlot(
  slot: Pick<SlotDef, 'direction' | 'width' | 'allowedDevices'>,
): readonly DeviceDef[] {
  return DEVICES.filter((device) => isDeviceCompatibleWithSlot(device, slot));
}

/** DEVICES.md Section 1 rule 4: switching from const-rail 'X' to binary-only normalizes 'X' -> 0. */
export function normalizeVectorForDevice(
  device: DeviceDef,
  vector: BitVector,
): BitVector {
  if (device.direction === 'output' || device.supportsUnknown) {
    return vector;
  }
  let changed = false;
  const out = vector.map((bit) => {
    if (bit === 'X') {
      changed = true;
      return 0;
    }
    return bit;
  });
  return changed ? Object.freeze(out) : vector;
}

/** Exact 17-entry 7-segment bitmask table from MD files/DEVICES.md Section 4. */
export const SEVEN_SEG_HEX_MASKS: Readonly<Record<string, SevenSegMask>> = Object.freeze({
  '0': { glyph: '0', segments: ['a', 'b', 'c', 'd', 'e', 'f'] },
  '1': { glyph: '1', segments: ['b', 'c'] },
  '2': { glyph: '2', segments: ['a', 'b', 'd', 'e', 'g'] },
  '3': { glyph: '3', segments: ['a', 'b', 'c', 'd', 'g'] },
  '4': { glyph: '4', segments: ['b', 'c', 'f', 'g'] },
  '5': { glyph: '5', segments: ['a', 'c', 'd', 'f', 'g'] },
  '6': { glyph: '6', segments: ['a', 'c', 'd', 'e', 'f', 'g'] },
  '7': { glyph: '7', segments: ['a', 'b', 'c'] },
  '8': { glyph: '8', segments: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] },
  '9': { glyph: '9', segments: ['a', 'b', 'c', 'd', 'f', 'g'] },
  A: { glyph: 'A', segments: ['a', 'b', 'c', 'e', 'f', 'g'] },
  B: { glyph: 'b', segments: ['c', 'd', 'e', 'f', 'g'] },
  C: { glyph: 'C', segments: ['a', 'd', 'e', 'f'] },
  D: { glyph: 'd', segments: ['b', 'c', 'd', 'e', 'g'] },
  E: { glyph: 'E', segments: ['a', 'd', 'e', 'f', 'g'] },
  F: { glyph: 'F', segments: ['a', 'e', 'f', 'g'] },
  X: { glyph: '—', segments: ['g'] },
});

const UNKNOWN_SEVEN_SEG_MASK: SevenSegMask = {
  glyph: '—',
  segments: ['g'],
};

/** Returns exact 7-segment mask for a 4-bit BitVector (or 'X' mask on any unknown bit). */
export function getSevenSegMask(vector: BitVector): SevenSegMask {
  const hex = toHexString(vector);
  return SEVEN_SEG_HEX_MASKS[hex] ?? UNKNOWN_SEVEN_SEG_MASK;
}
