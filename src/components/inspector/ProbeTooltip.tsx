'use client';

import * as React from 'react';
import {
  toBinaryString,
  toHexString,
  toSignedInt,
  toThreeStateString,
  toUnsignedInt,
} from '@/content/registry';
import type { BitVector } from '@/content/registry';

export interface ProbeTooltipProps {
  readonly netId: string | null;
  readonly value: BitVector | undefined;
  readonly lastChangedTick: number | null;
  readonly x: number;
  readonly y: number;
}

/** Universal hover tooltip displaying all 5 formats + last changed tick. */
export function ProbeTooltip({ netId, value, lastChangedTick, x, y }: ProbeTooltipProps) {
  if (!netId || !value) return null;

  const bin = toBinaryString(value);
  const hex = toHexString(value);
  const u = toUnsignedInt(value);
  const s = toSignedInt(value);
  const tri = toThreeStateString(value);

  return (
    <div
      role="tooltip"
      data-testid="probe-tooltip"
      style={{
        left: `${Math.min(x + 14, typeof window !== 'undefined' ? window.innerWidth - 240 : x)}px`,
        top: `${Math.max(56, y + 14)}px`,
      }}
      className="pointer-events-none fixed z-40 rounded-[10px] border border-border-subtle bg-surface px-3 py-2 font-mono text-[11px] text-text-primary l1-tabular"
    >
      <div className="mb-0.5 flex items-center justify-between gap-4 font-semibold">
        <span>{netId}</span>
        <span className="text-text-muted">
          {lastChangedTick !== null ? `t = ${lastChangedTick}` : 'static'}
        </span>
      </div>
      <div className="text-text-muted">
        Bin {bin} · Hex {hex}
      </div>
      <div className="text-text-muted">
        U {u ?? 'X'} · S {s ?? 'X'} · 3-St {tri}
      </div>
    </div>
  );
}
