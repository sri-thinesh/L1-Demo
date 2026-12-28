import { describe, expect, it } from 'vitest';
import { fromMsbString, toBinaryString } from '../engine/core/format-bits';
import {
  DEVICES,
  getCompatibleDevicesForSlot,
  getDeviceDef,
  getSevenSegMask,
  isDeviceCompatibleWithSlot,
  listInputDevices,
  listOutputDevices,
  normalizeVectorForDevice,
  SEVEN_SEG_HEX_MASKS,
} from './devices';

describe('device catalog and compatibility rules', () => {
  it('defines exactly 7 input and 9 output devices (16 total)', () => {
    expect(DEVICES).toHaveLength(16);
    expect(listInputDevices()).toHaveLength(7);
    expect(listOutputDevices()).toHaveLength(9);
    expect(getDeviceDef('dip-bank-4')?.name).toBe('4-bit switch bank');
    expect(getDeviceDef('unknown-device')).toBeUndefined();
  });

  it('enforces direction, width bounds, and allowedDevices strictly', () => {
    const dip4 = getDeviceDef('dip-bank-4')!;
    const led1 = getDeviceDef('led-discrete')!;
    const toggleBank = getDeviceDef('toggle-bank')!;
    const opSlot = {
      direction: 'input' as const,
      width: 3,
      allowedDevices: ['toggle-bank', 'const-rail'],
    };

    expect(isDeviceCompatibleWithSlot(toggleBank, opSlot)).toBe(true);
    expect(isDeviceCompatibleWithSlot(dip4, opSlot)).toBe(false);
    expect(isDeviceCompatibleWithSlot(led1, opSlot)).toBe(false);
    expect(getCompatibleDevicesForSlot(opSlot).map((d) => d.id)).toEqual([
      'toggle-bank',
      'const-rail',
    ]);
  });

  it('normalizes X bits to 0 only when switching to binary-only input devices', () => {
    const constRail = getDeviceDef('const-rail')!;
    const dip4 = getDeviceDef('dip-bank-4')!;
    const ledBank = getDeviceDef('led-bank')!;
    const vecWithX = fromMsbString('1X0X', 4);
    const vecBinary = fromMsbString('1010', 4);

    expect(toBinaryString(normalizeVectorForDevice(dip4, vecWithX))).toBe('1000');
    expect(normalizeVectorForDevice(dip4, vecBinary)).toBe(vecBinary);
    expect(normalizeVectorForDevice(constRail, vecWithX)).toBe(vecWithX);
    expect(normalizeVectorForDevice(ledBank, vecWithX)).toBe(vecWithX);
  });

  it('matches exact 17-entry 7-segment hex bitmask table from DEVICES.md Section 4', () => {
    const expected: readonly (readonly [string, string, string, string])[] = [
      ['0000', '0', 'abcdef', '0'],
      ['0001', '1', 'bc', '1'],
      ['0010', '2', 'abdeg', '2'],
      ['0011', '3', 'abcdg', '3'],
      ['0100', '4', 'bcfg', '4'],
      ['0101', '5', 'acdfg', '5'],
      ['0110', '6', 'acdefg', '6'],
      ['0111', '7', 'abc', '7'],
      ['1000', '8', 'abcdefg', '8'],
      ['1001', '9', 'abcdfg', '9'],
      ['1010', 'A', 'abcefg', 'A'],
      ['1011', 'B', 'cdefg', 'b'],
      ['1100', 'C', 'adef', 'C'],
      ['1101', 'D', 'bcdeg', 'd'],
      ['1110', 'E', 'adefg', 'E'],
      ['1111', 'F', 'aefg', 'F'],
      ['1X10', 'X', 'g', '—'],
    ];

    expect(Object.keys(SEVEN_SEG_HEX_MASKS)).toHaveLength(17);
    for (const [bits, key, segs, glyph] of expected) {
      const tableMask = SEVEN_SEG_HEX_MASKS[key];
      expect(tableMask).toBeDefined();
      expect(tableMask?.glyph).toBe(glyph);
      expect(tableMask?.segments.join('')).toBe(segs);

      const resolved = getSevenSegMask(fromMsbString(bits, 4));
      expect(resolved.glyph).toBe(glyph);
      expect(resolved.segments.join('')).toBe(segs);
    }
  });
});
