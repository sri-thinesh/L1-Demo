import { describe, expect, it } from 'vitest';
import { alu4BitDatapathEngine } from '../circuits/alu-4bit-datapath';
import { computeCausalCone } from './causal-cone';

describe('static topological causal cone BFS', () => {
  it('isolates FLAG_C without pulling FLAG_Z_RAW, FLAG_N_RAW, FLAG_V_RAW, or RES_REG', () => {
    const cone = computeCausalCone(alu4BitDatapathEngine, 'FLAG_C');
    expect(cone.netIds.has('FLAG_C')).toBe(true);
    expect(cone.netBits.has('FLAG_REG:2')).toBe(true);
    expect(cone.netBits.has('FLAG_REG:3')).toBe(false);
    expect(cone.netIds.has('FLAG_C_RAW')).toBe(true);
    expect(cone.netIds.has('C0')).toBe(true);
    expect(cone.netIds.has('C4')).toBe(true);
    expect(cone.netIds.has('A_BUS')).toBe(true);
    expect(cone.netIds.has('B_BUS')).toBe(true);
    expect(cone.netIds.has('OP')).toBe(true);
    expect(cone.netIds.has('REG_MODE')).toBe(true);
    expect(cone.netIds.has('CLK')).toBe(true);
    expect(cone.netIds.has('RST')).toBe(true);

    // Excluded sibling/unrelated paths
    expect(cone.netIds.has('FLAG_Z_RAW')).toBe(false);
    expect(cone.netIds.has('FLAG_N_RAW')).toBe(false);
    expect(cone.netIds.has('FLAG_V_RAW')).toBe(false);
    expect(cone.netIds.has('FLAG_Z')).toBe(false);
    expect(cone.netIds.has('RES_REG')).toBe(false);
    expect(cone.netIds.has('ADD_SUM')).toBe(false);
    expect(cone.netIds.has('ALU_OUT')).toBe(false);
    expect(cone.nodeIds.has('flag-zn')).toBe(false);
    expect(cone.nodeIds.has('reg-res')).toBe(false);
  });

  it('tracks bit-level dependencies on RES_REG:0 (includes A_BUS:1 via SHR, excludes B_BUS:1..3 and A_BUS:2..3)', () => {
    const cone = computeCausalCone(alu4BitDatapathEngine, 'RES_REG', 0);
    expect(cone.netBits.has('A_BUS:0')).toBe(true);
    expect(cone.netBits.has('A_BUS:1')).toBe(true);
    expect(cone.netBits.has('B_BUS:0')).toBe(true);
    expect(cone.netBits.has('OP:0')).toBe(true);
    expect(cone.netBits.has('A_BUS:2')).toBe(false);
    expect(cone.netBits.has('A_BUS:3')).toBe(false);
    expect(cone.netBits.has('B_BUS:1')).toBe(false);
    expect(cone.netBits.has('B_BUS:2')).toBe(false);
    expect(cone.netBits.has('B_BUS:3')).toBe(false);
    expect(cone.nodeIds.has('fa1')).toBe(false);
    expect(cone.nodeIds.has('flag-cv')).toBe(false);
  });

  it('pulls all 4 bits of ALU_OUT for FLAG_Z', () => {
    const cone = computeCausalCone(alu4BitDatapathEngine, 'FLAG_Z');
    for (let i = 0; i < 4; i += 1) {
      expect(cone.netBits.has(`ALU_OUT:${i}`)).toBe(true);
    }
    expect(cone.netIds.has('FLAG_C_RAW')).toBe(false);
  });

  it('returns empty sets for unknown net and throws RangeError on invalid bitIndex', () => {
    const empty = computeCausalCone(alu4BitDatapathEngine, 'NO_SUCH_NET');
    expect(empty.netIds.size).toBe(0);
    expect(() => computeCausalCone(alu4BitDatapathEngine, 'RES_REG', 4)).toThrow(
      RangeError,
    );
  });
});
