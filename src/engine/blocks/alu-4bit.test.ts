import { describe, expect, it } from 'vitest';
import { fromMsbString, toBinaryString } from '../core/format-bits';
import { evaluateAlu4Bit } from './alu-4bit';

// All 15 golden vectors from MD files/CIRCUITS.md section 6.
const GOLDENS: readonly (readonly [string, string, string, string, string])[] = [
  ['0011', '0100', '000', '0111', '0000'],
  ['1111', '0001', '000', '0000', '1100'],
  ['0111', '0001', '000', '1000', '0011'],
  ['0111', '0011', '001', '0100', '0100'],
  ['1001', '0100', '001', '0101', '0101'],
  ['0011', '0101', '001', '1110', '0010'],
  ['0110', '0110', '001', '0000', '1100'],
  ['1100', '1010', '010', '1000', '0010'],
  ['1100', '1010', '011', '1110', '0010'],
  ['1100', '1010', '100', '0110', '0000'],
  ['1010', '0000', '101', '0101', '0000'],
  ['1011', '0000', '110', '0110', '0100'],
  ['1011', '0000', '111', '0101', '0100'],
  ['1X10', '0101', '010', '0X00', 'X000'],
  ['1X10', '0001', '010', '0000', '1000'],
];

describe('alu-4bit block', () => {
  it('matches all 15 golden vectors', () => {
    for (const [a, b, op, expOut, expZcnv] of GOLDENS) {
      const got = evaluateAlu4Bit(
        fromMsbString(a, 4),
        fromMsbString(b, 4),
        fromMsbString(op, 3),
      );
      expect(toBinaryString(got.result)).toBe(expOut);
      expect(`${got.zRaw}${got.cRaw}${got.nRaw}${got.vRaw}`).toBe(expZcnv);
    }
  });

  it('passes exhaustive 16 x 16 x 8 = 2,048 binary sweep against independent JS ref', () => {
    for (let a = 0; a < 16; a += 1) {
      for (let b = 0; b < 16; b += 1) {
        for (let op = 0; op < 8; op += 1) {
          const got = evaluateAlu4Bit(
            fromMsbString(a.toString(2).padStart(4, '0'), 4),
            fromMsbString(b.toString(2).padStart(4, '0'), 4),
            fromMsbString(op.toString(2).padStart(3, '0'), 3),
          );
          let expRes = 0;
          let expC = 0;
          let expV = 0;
          if (op === 0) {
            const s = a + b;
            expRes = s & 0xf;
            expC = s > 15 ? 1 : 0;
            const c3 = (((a & 7) + (b & 7)) >> 3) & 1;
            expV = c3 ^ expC;
          } else if (op === 1) {
            const bInv = ~b & 0xf;
            const s = a + bInv + 1;
            expRes = s & 0xf;
            expC = s > 15 ? 1 : 0;
            const c3 = (((a & 7) + (bInv & 7) + 1) >> 3) & 1;
            expV = c3 ^ expC;
          } else if (op === 2) {
            expRes = a & b;
          } else if (op === 3) {
            expRes = a | b;
          } else if (op === 4) {
            expRes = a ^ b;
          } else if (op === 5) {
            expRes = ~a & 0xf;
          } else if (op === 6) {
            expRes = (a << 1) & 0xf;
            expC = (a >> 3) & 1;
          } else {
            expRes = a >> 1;
            expC = a & 1;
          }
          const expZ = expRes === 0 ? 1 : 0;
          const expN = (expRes >> 3) & 1;

          expect(toBinaryString(got.result)).toBe(expRes.toString(2).padStart(4, '0'));
          expect([got.zRaw, got.cRaw, got.nRaw, got.vRaw]).toEqual([
            expZ,
            expC,
            expN,
            expV,
          ]);
        }
      }
    }
  });

  it('forces ALU_OUT=XXXX and all 4 flags=X when OP contains X', () => {
    const got = evaluateAlu4Bit(
      fromMsbString('0000', 4),
      fromMsbString('0000', 4),
      fromMsbString('01X', 3),
    );
    expect(toBinaryString(got.result)).toBe('XXXX');
    expect([got.zRaw, got.cRaw, got.nRaw, got.vRaw]).toEqual(['X', 'X', 'X', 'X']);
  });
});
