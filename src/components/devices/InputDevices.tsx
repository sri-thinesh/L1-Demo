'use client';

import * as React from 'react';
import {
  toBinaryString,
  toHexString,
  toSignedInt,
  toUnsignedInt,
} from '@/content/registry';
import type { Bit, BitVector } from '@/content/registry';
import { cn } from '@/components/ui/cn';

export interface InputDeviceProps {
  readonly slotId: string;
  readonly netId: string;
  readonly width: number;
  readonly value: BitVector;
  readonly onToggleBit: (bitIndex: number) => void;
  readonly onPushReset?: () => void;
  readonly onClockStep?: () => void;
  readonly onClockHalfEdge?: () => void;
  readonly autoRun?: boolean;
  readonly onToggleAutoRun?: () => void;
}

function bitToneClass(bit: Bit): string {
  if (bit === 1) return 'border-sig-1 bg-sig-1 text-surface';
  if (bit === 'X') return 'border-sig-x border-dashed bg-surface text-sig-x';
  return 'border-border-strong bg-surface text-text-primary';
}

function formatHoverSummary(vec: BitVector): string {
  const bin = toBinaryString(vec);
  const hex = toHexString(vec);
  const u = toUnsignedInt(vec);
  const s = toSignedInt(vec);
  return `Bin ${bin} · Hex ${hex} · U ${u ?? 'X'} · S ${s ?? 'X'}`;
}

/** Canonical 'dip-bank-4' device — UI display copy is strictly '4-bit switch bank'. */
export function DipBank4Device({ slotId, netId, value, onToggleBit }: InputDeviceProps) {
  const indices = [3, 2, 1, 0];
  return (
    <div
      className="flex h-full w-full items-center justify-between gap-1 px-1.5"
      title={formatHoverSummary(value)}
    >
      {indices.map((bitIndex) => {
        const bit = value[bitIndex] ?? 0;
        const label = bit === 'X' ? 'X' : String(bit);
        return (
          <button
            key={bitIndex}
            type="button"
            data-testid={`input-${slotId}-bit-${bitIndex}`}
            aria-label={`${netId} bit ${bitIndex} (${label})`}
            aria-pressed={bit === 1}
            onClick={() => onToggleBit(bitIndex)}
            className={cn(
              'flex h-10 min-w-[34px] flex-1 flex-col items-center justify-center rounded-[6px] border font-mono text-xs font-medium l1-tabular transition-colors duration-150 ease-out cursor-pointer',
              bitToneClass(bit),
            )}
          >
            <span>{label}</span>
            <span className="text-[9px] leading-none opacity-75">b{bitIndex}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Individual bit switch bank (MSB left, LSB right) with arrow-key focus movement. */
export function ToggleBankDevice({
  slotId,
  netId,
  width,
  value,
  onToggleBit,
}: InputDeviceProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const indices = Array.from({ length: width }, (_, i) => width - 1 - i);

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, pos: number) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const buttons = containerRef.current?.querySelectorAll('button');
    if (!buttons || buttons.length === 0) return;
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextPos = (pos + delta + buttons.length) % buttons.length;
    buttons[nextPos]?.focus();
  }

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={`${netId} switch bank`}
      className="flex h-full w-full items-center justify-between gap-1 px-1.5"
      title={formatHoverSummary(value)}
    >
      {indices.map((bitIndex, pos) => {
        const bit = value[bitIndex] ?? 0;
        const label = bit === 'X' ? 'X' : String(bit);
        return (
          <button
            key={bitIndex}
            type="button"
            data-testid={`input-${slotId}-bit-${bitIndex}`}
            aria-label={`${netId} bit ${bitIndex} (${label})`}
            aria-pressed={bit === 1}
            onClick={() => onToggleBit(bitIndex)}
            onKeyDown={(e) => handleKeyDown(e, pos)}
            className={cn(
              'flex h-9 min-w-[34px] flex-1 flex-col items-center justify-center rounded-[6px] border font-mono text-xs font-medium l1-tabular transition-colors duration-150 ease-out cursor-pointer',
              bitToneClass(bit),
            )}
          >
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Single-bit toggle switch (0 <-> 1). */
export function ToggleSwitchDevice({
  slotId,
  netId,
  value,
  onToggleBit,
}: InputDeviceProps) {
  const bit = value[0] ?? 0;
  const label = bit === 'X' ? 'X' : String(bit);
  return (
    <div className="flex h-full w-full items-center justify-between gap-2 px-2">
      <button
        type="button"
        data-testid={`input-${slotId}-bit-0`}
        aria-label={`${netId} toggle (${label})`}
        aria-pressed={bit === 1}
        onClick={() => onToggleBit(0)}
        className={cn(
          'flex h-8 w-full items-center justify-between rounded-[8px] border px-2.5 font-mono text-xs font-medium l1-tabular transition-colors duration-150 ease-out cursor-pointer',
          bitToneClass(bit),
        )}
      >
        <span>{bit === 1 ? 'Reg' : bit === 0 ? 'Bypass' : 'X'}</span>
        <span>{label}</span>
      </button>
    </div>
  );
}

/** Momentary push button for RST (clears registers) or CLK (single cycle). */
export function PushButtonDevice({
  slotId,
  netId,
  value,
  onPushReset,
  onClockStep,
  onToggleBit,
}: InputDeviceProps) {
  const bit = value[0] ?? 0;
  const label = netId === 'RST' ? 'Pulse RST' : 'Pulse CLK';
  function handleClick() {
    if (netId === 'RST' && onPushReset) {
      onPushReset();
      return;
    }
    if (netId === 'CLK' && onClockStep) {
      onClockStep();
      return;
    }
    onToggleBit(0);
  }
  return (
    <div className="flex h-full w-full items-center px-2">
      <button
        type="button"
        data-testid={`input-${slotId}-bit-0`}
        aria-label={`${netId} ${label} (${bit === 'X' ? 'X' : String(bit)})`}
        onClick={handleClick}
        className="flex h-8 w-full items-center justify-center rounded-[8px] border border-border-strong bg-surface px-2.5 text-xs font-medium text-text-primary transition-colors duration-150 ease-out hover:bg-well cursor-pointer"
      >
        {label}
      </button>
    </div>
  );
}

/** Clock generator with Step Edge, Run/Pause, and Half-Edge controls. */
export function ClockGenDevice({
  slotId,
  netId,
  value,
  onClockStep,
  onClockHalfEdge,
  autoRun = false,
  onToggleAutoRun,
}: InputDeviceProps) {
  const bit = value[0] ?? 0;
  return (
    <div className="flex h-full w-full items-center gap-1 px-1.5">
      <button
        type="button"
        data-testid={`input-${slotId}-bit-0`}
        aria-label={`${netId} step rising edge (currently ${bit === 'X' ? 'X' : String(bit)})`}
        onClick={() => onClockStep?.()}
        className={cn(
          'flex h-8 flex-1 items-center justify-center rounded-[6px] border px-2 font-mono text-xs font-medium whitespace-nowrap transition-colors duration-150 ease-out cursor-pointer',
          bit === 1
            ? 'border-sig-pulse bg-sig-pulse text-surface'
            : 'border-border-strong bg-surface text-text-primary hover:bg-well',
        )}
      >
        Edge ({bit === 'X' ? 'X' : String(bit)})
      </button>
      <button
        type="button"
        aria-label={autoRun ? 'Pause clock' : 'Run clock'}
        aria-pressed={autoRun}
        onClick={() => onToggleAutoRun?.()}
        className={cn(
          'flex h-8 items-center justify-center rounded-[6px] border px-2 text-[11px] font-medium transition-colors duration-150 ease-out cursor-pointer',
          autoRun
            ? 'border-accent bg-accent text-surface'
            : 'border-border-strong bg-surface text-text-primary hover:bg-well',
        )}
      >
        {autoRun ? 'Stop' : 'Run'}
      </button>
      <button
        type="button"
        aria-label="Toggle clock half-edge"
        onClick={() => onClockHalfEdge?.()}
        className="flex h-8 items-center justify-center rounded-[6px] border border-border-subtle bg-surface px-1.5 font-mono text-[10px] text-text-muted hover:text-text-primary cursor-pointer"
        title="Half-edge toggle (0 ↔ 1)"
      >
        0/1
      </button>
    </div>
  );
}
