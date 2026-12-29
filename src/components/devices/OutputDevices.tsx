'use client';

import * as React from 'react';
import {
  getSevenSegMask,
  toBinaryString,
  toHexString,
  toSignedInt,
  toThreeStateString,
  toUnsignedInt,
  VALUE_READOUT_FORMATS,
} from '@/content/registry';
import type {
  Bit,
  BitVector,
  SevenSegSegment,
  ValueReadoutFormat,
} from '@/content/registry';
import { cn } from '@/components/ui/cn';

export interface OutputDeviceProps {
  readonly slotId: string;
  readonly netId: string;
  readonly width: number;
  readonly value: BitVector;
  readonly onSelectCausalBit?: (target: string) => void;
}

const SEG_PATHS: Readonly<Record<SevenSegSegment, string>> = {
  a: 'M8,4 L26,4 L23,8 L11,8 Z',
  b: 'M27,5 L30,8 L29,22 L26,24 L24,21 L25,9 Z',
  c: 'M26,26 L29,28 L28,42 L24,45 L22,41 L23,29 Z',
  d: 'M7,46 L10,42 L22,42 L24,46 L21,48 L9,48 Z',
  e: 'M4,42 L5,28 L8,26 L10,29 L9,41 L6,45 Z',
  f: 'M5,22 L6,8 L9,5 L11,9 L10,21 L7,24 Z',
  g: 'M9,24 L24,24 L26,25.5 L24,27 L9,27 L7,25.5 Z',
};

function formatAllHover(vec: BitVector): string {
  const hex = toHexString(vec);
  const u = toUnsignedInt(vec);
  const s = toSignedInt(vec);
  const bin = toBinaryString(vec);
  const tri = toThreeStateString(vec);
  return `Hex ${hex} · U ${u ?? 'X'} · S ${s ?? 'X'} · Bin ${bin} · 3-State ${tri}`;
}

/** Single-bit LED indicator with non-color cues (solid fill vs hollow ring vs dashed X). */
export function LedDiscreteDevice({
  netId,
  value,
  onSelectCausalBit,
}: OutputDeviceProps) {
  const bit: Bit = value[0] ?? 'X';
  return (
    <button
      type="button"
      onClick={() => onSelectCausalBit?.(netId)}
      aria-label={`${netId} LED (${bit === 'X' ? 'X' : String(bit)})`}
      className="flex h-full w-full items-center justify-center gap-2 px-2 cursor-pointer"
    >
      <span
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[11px] font-semibold l1-tabular',
          bit === 1
            ? 'border-sig-1 bg-sig-1 text-surface'
            : bit === 'X'
              ? 'border-sig-x border-dashed bg-surface text-sig-x'
              : 'border-sig-0 bg-surface text-sig-0',
        )}
      >
        {bit === 'X' ? 'X' : String(bit)}
      </span>
      <span className="font-mono text-xs text-text-muted">
        {bit === 1 ? 'HIGH' : bit === 'X' ? 'UNK' : 'LOW'}
      </span>
    </button>
  );
}

/** Row of per-bit LEDs ordered MSB left to LSB right. Clicking a bit toggles its causal cone. */
export function LedBankDevice({
  netId,
  width,
  value,
  onSelectCausalBit,
}: OutputDeviceProps) {
  const indices = Array.from({ length: width }, (_, i) => width - 1 - i);
  return (
    <div
      className="flex h-full w-full items-center justify-around gap-1 px-1.5"
      title={formatAllHover(value)}
    >
      {indices.map((bitIndex) => {
        const bit = value[bitIndex] ?? 'X';
        return (
          <button
            key={bitIndex}
            type="button"
            onClick={() => onSelectCausalBit?.(`${netId}:${bitIndex}`)}
            aria-label={`${netId} bit ${bitIndex} (${bit === 'X' ? 'X' : String(bit)})`}
            className="flex flex-col items-center gap-0.5 cursor-pointer"
          >
            <span
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-semibold l1-tabular',
                bit === 1
                  ? 'border-sig-1 bg-sig-1 text-surface'
                  : bit === 'X'
                    ? 'border-sig-x border-dashed bg-surface text-sig-x'
                    : 'border-sig-0 bg-surface text-sig-0',
              )}
            >
              {bit === 'X' ? 'X' : String(bit)}
            </span>
            <span className="font-mono text-[9px] leading-none text-text-muted">
              b{bitIndex}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Compact segmented LED bar graph. Clicking toggles whole-bus causal cone. */
export function LedBarDevice({
  netId,
  width,
  value,
  onSelectCausalBit,
}: OutputDeviceProps) {
  const indices = Array.from({ length: width }, (_, i) => width - 1 - i);
  return (
    <button
      type="button"
      onClick={() => onSelectCausalBit?.(netId)}
      aria-label={`${netId} bar graph ${toBinaryString(value)}`}
      title={formatAllHover(value)}
      className="flex h-full w-full items-center justify-center gap-1 px-2 cursor-pointer"
    >
      {indices.map((bitIndex) => {
        const bit = value[bitIndex] ?? 'X';
        return (
          <span
            key={bitIndex}
            className={cn(
              'h-5 flex-1 rounded-[3px] border',
              bit === 1
                ? 'border-sig-1 bg-sig-1'
                : bit === 'X'
                  ? 'border-sig-x border-dashed bg-surface'
                  : 'border-sig-0 bg-well',
            )}
          />
        );
      })}
      <span className="ml-1 font-mono text-[11px] font-medium text-text-primary l1-tabular">
        {toBinaryString(value)}
      </span>
    </button>
  );
}

/** Authentic 7-segment hex display matching DEVICES.md Section 4 bitmask table. */
export function SevenSegHexDevice({
  netId,
  value,
  onSelectCausalBit,
}: OutputDeviceProps) {
  const mask = getSevenSegMask(value);
  const lit = new Set(mask.segments);
  const hasX = toHexString(value) === 'X';
  const unsigned = toUnsignedInt(value);
  const signed = toSignedInt(value);

  return (
    <button
      type="button"
      onClick={() => onSelectCausalBit?.(netId)}
      aria-label={`${netId} seven segment ${mask.glyph} (binary ${toBinaryString(value)})`}
      title={`Hex ${hasX ? 'X' : mask.glyph} · U ${unsigned ?? 'X'} · S ${signed ?? 'X'} · Bin ${toBinaryString(value)}`}
      className="flex h-full w-full items-center justify-center gap-3 px-2 cursor-pointer"
    >
      <svg
        width="34"
        height="52"
        viewBox="0 0 34 52"
        aria-hidden="true"
        className={cn(
          'rounded-[4px] border p-0.5',
          hasX ? 'border-dashed border-sig-x bg-surface' : 'border-border-subtle bg-well',
        )}
      >
        {(Object.keys(SEG_PATHS) as SevenSegSegment[]).map((seg) => {
          const on = lit.has(seg);
          return (
            <path
              key={seg}
              d={SEG_PATHS[seg]}
              fill={
                on ? (hasX ? 'var(--sig-x)' : 'var(--sig-1)') : 'var(--border-subtle)'
              }
            />
          );
        })}
      </svg>
      <div className="flex flex-col items-start text-left font-mono l1-tabular">
        <span className="text-sm font-semibold text-text-primary">{mask.glyph}</span>
        <span className="text-[11px] text-text-muted">
          {unsigned === null ? 'X' : `${unsigned} / ${signed}`}
        </span>
      </div>
    </button>
  );
}

/** Multi-format numeric tile cycling Hex -> Unsigned -> Signed -> Binary -> 3-State. */
export function ValueReadoutDevice({ netId, value }: OutputDeviceProps) {
  const [formatIdx, setFormatIdx] = React.useState(0);
  const fmt: ValueReadoutFormat = VALUE_READOUT_FORMATS[formatIdx] ?? 'hex';

  let displayText: string;
  let fmtLabel: string;
  if (fmt === 'hex') {
    displayText = toHexString(value);
    fmtLabel = 'HEX';
  } else if (fmt === 'unsigned') {
    const u = toUnsignedInt(value);
    displayText = u === null ? 'X' : String(u);
    fmtLabel = 'DEC';
  } else if (fmt === 'signed') {
    const s = toSignedInt(value);
    displayText = s === null ? 'X' : s > 0 ? `+${s}` : String(s);
    fmtLabel = 'SGN';
  } else if (fmt === 'binary') {
    displayText = toBinaryString(value);
    fmtLabel = 'BIN';
  } else {
    displayText = toThreeStateString(value);
    fmtLabel = '3-ST';
  }

  const hasX = toHexString(value) === 'X';
  return (
    <button
      type="button"
      onClick={() => setFormatIdx((i) => (i + 1) % VALUE_READOUT_FORMATS.length)}
      aria-label={`${netId} readout ${fmtLabel} ${displayText}`}
      title={formatAllHover(value)}
      className="flex h-full w-full items-center justify-between gap-2 px-3 font-mono l1-tabular cursor-pointer"
    >
      <span className="text-[10px] font-medium text-text-muted">{fmtLabel}</span>
      <span
        className={cn(
          'text-base font-semibold',
          hasX ? 'text-sig-x' : 'text-text-primary',
        )}
      >
        {displayText}
      </span>
    </button>
  );
}

/** Four status flag pills strictly ordered Z, C, N, V ([3]=Z, [2]=C, [1]=N, [0]=V). */
export function FlagLampsDevice({ netId, value, onSelectCausalBit }: OutputDeviceProps) {
  const flags: readonly (readonly ['Z' | 'C' | 'N' | 'V', number])[] = [
    ['Z', 3],
    ['C', 2],
    ['N', 1],
    ['V', 0],
  ];
  return (
    <div className="flex h-full w-full items-center justify-around gap-1 px-1.5">
      {flags.map(([label, bitIndex]) => {
        const bit = value[bitIndex] ?? 'X';
        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelectCausalBit?.(`${netId}:${bitIndex}`)}
            aria-label={`${label} flag (${bit === 'X' ? 'X' : String(bit)})`}
            className={cn(
              'flex h-9 min-w-[34px] flex-1 flex-col items-center justify-center rounded-[6px] border font-mono text-xs font-semibold l1-tabular cursor-pointer',
              bit === 1
                ? 'border-sig-1 bg-sig-1 text-surface'
                : bit === 'X'
                  ? 'border-sig-x border-dashed bg-surface text-sig-x'
                  : 'border-border-subtle bg-well text-text-primary',
            )}
          >
            <span>{label}</span>
            <span className="text-[9px] leading-none opacity-80">
              {bit === 'X' ? 'X' : String(bit)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
