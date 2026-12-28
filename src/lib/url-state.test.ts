import { describe, expect, it } from 'vitest';
import { fromMsbString, getCircuitDef, toBinaryString } from '../content/registry';
import {
  parseWorkspaceUrl,
  serializeWorkspaceUrl,
  type WorkspaceUrlSnapshot,
} from './url-state';

describe('URL state serializer & parser', () => {
  const circuit = getCircuitDef('alu-4bit-datapath')!;

  it('round-trips full share state including X bits, non-default slots, zoom, taps, wt, and present=1', () => {
    const snapshot: WorkspaceUrlSnapshot = {
      inputValues: {
        A: fromMsbString('1X10', 4),
        B: fromMsbString('0101', 4),
        OP: fromMsbString('010', 3),
        REG_MODE: fromMsbString('1', 1),
        CLK: fromMsbString('1', 1),
        RST: fromMsbString('0', 1),
      },
      registerState: {
        A_REG: fromMsbString('1010', 4),
        B_REG: fromMsbString('0001', 4),
        RES_REG: fromMsbString('0X00', 4),
        FLAG_REG: fromMsbString('X000', 4),
      },
      slotDevices: {
        'in-a': 'const-rail',
        'in-b': 'dip-bank-4', // default, should be omitted from slots=
        'out-res': 'value-readout',
      },
      viewMode: 'schematic',
      zoomPath: ['adder-4bit'],
      timingChannels: ['CLK', 'C1', 'C2', 'ALU_OUT'],
      activeWalkthroughId: 'wt-05',
      presentMode: true,
    };

    const query = serializeWorkspaceUrl(snapshot, circuit);
    expect(query).toContain('v=1');
    expect(query).toContain('a=1X10');
    expect(query).toContain('slots=in-a%3Aconst-rail%2Cout-res%3Avalue-readout');
    expect(query).not.toContain('in-b');
    expect(query).toContain('view=schematic');
    expect(query).toContain('zoom=adder-4bit');
    expect(query).toContain('taps=CLK%2CC1%2CC2%2CALU_OUT');
    expect(query).toContain('wt=wt-05');
    expect(query).toContain('present=1');

    const parsed = parseWorkspaceUrl(query, circuit);
    expect(parsed.urlResetNotice).toBe(false);
    expect(parsed.isFullShare).toBe(true);
    expect(toBinaryString(parsed.inputValues['A']!)).toBe('1X10');
    expect(toBinaryString(parsed.inputValues['B']!)).toBe('0101');
    expect(toBinaryString(parsed.inputValues['OP']!)).toBe('010');
    expect(toBinaryString(parsed.inputValues['REG_MODE']!)).toBe('1');
    expect(toBinaryString(parsed.inputValues['CLK']!)).toBe('1');
    expect(toBinaryString(parsed.inputValues['RST']!)).toBe('0');
    expect(toBinaryString(parsed.registerState.RES_REG)).toBe('0X00');
    expect(parsed.slotDevices['in-a']).toBe('const-rail');
    expect(parsed.slotDevices['out-res']).toBe('value-readout');
    expect(parsed.viewMode).toBe('schematic');
    expect(parsed.zoomPath).toEqual(['adder-4bit']);
    expect(parsed.timingChannels).toEqual(['CLK', 'C1', 'C2', 'ALU_OUT']);
    expect(parsed.activeWalkthroughId).toBe('wt-05');
    expect(parsed.presentMode).toBe(true);
  });

  it('ignores unknown keys silently and rejects legacy ?view=breadboard plus malformed keys', () => {
    const unknown = parseWorkspaceUrl('?foo=bar&baz=123', circuit);
    expect(unknown.urlResetNotice).toBe(false);

    const legacy = parseWorkspaceUrl('?view=breadboard', circuit);
    expect(legacy.viewMode).toBe('system');
    expect(legacy.urlResetNotice).toBe(true);

    const bad = parseWorkspaceUrl(
      '?a=9999&op=01&regs=0000,1111&slots=in-op:dip-bank-4&view=xray&zoom=XOR2&taps=CLK,NOPE&wt=wt-99&present=yes',
      circuit,
    );
    expect(bad.urlResetNotice).toBe(true);
    expect(toBinaryString(bad.inputValues['A']!)).toBe('0011');
    expect(toBinaryString(bad.inputValues['OP']!)).toBe('000');
    expect(bad.slotDevices['in-op']).toBe('toggle-bank');
    expect(bad.xrayGate).toBe('NOT');
    expect(bad.zoomPath).toEqual([]);
    expect(bad.timingChannels).toEqual([...circuit.defaultTimingChannels]);
    expect(bad.activeWalkthroughId).toBeNull();
    expect(bad.presentMode).toBe(false);
  });

  it('applies dual precedence: v=1 ignores stale localStorage; partial URL merges over localStorage', () => {
    const stored = {
      inputValues: {
        A: fromMsbString('1111', 4),
        B: fromMsbString('1010', 4),
      },
      slotDevices: { 'in-a': 'hex-keypad' },
      timingChannels: ['CLK', 'RES_REG'],
    };

    const fullShare = parseWorkspaceUrl('?v=1&a=0001', circuit, stored);
    expect(fullShare.isFullShare).toBe(true);
    expect(toBinaryString(fullShare.inputValues['A']!)).toBe('0001');
    expect(toBinaryString(fullShare.inputValues['B']!)).toBe('0100'); // circuit default, NOT stored 1010
    expect(fullShare.slotDevices['in-a']).toBe('dip-bank-4'); // circuit default, NOT stored hex-keypad

    const partial = parseWorkspaceUrl('?a=0001', circuit, stored);
    expect(partial.isFullShare).toBe(false);
    expect(toBinaryString(partial.inputValues['A']!)).toBe('0001'); // URL wins
    expect(toBinaryString(partial.inputValues['B']!)).toBe('1010'); // localStorage wins over default
    expect(partial.slotDevices['in-a']).toBe('hex-keypad');
    expect(partial.timingChannels).toEqual(['CLK', 'RES_REG']);
  });
});
