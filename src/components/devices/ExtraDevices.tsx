'use client';

import * as React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { fromMsbString, toBinaryString, toHexString } from '@/content/registry';
import type { Bit, BitVector } from '@/content/registry';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/components/ui/cn';

const HEX_KEYS = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
] as const;

export interface HexKeypadProps {
  readonly slotId: string;
  readonly netId: string;
  readonly value: BitVector;
  readonly onSetVector: (vec: BitVector) => void;
}

/** 4-bit atomic hex keypad (0-F) opening inside an unclipped popover. */
export function HexKeypadDevice({ slotId, netId, value, onSetVector }: HexKeypadProps) {
  const [open, setOpen] = React.useState(false);
  const currentHex = toHexString(value);

  function selectHex(hexChar: string) {
    const num = Number.parseInt(hexChar, 16);
    const bin = num.toString(2).padStart(4, '0');
    onSetVector(fromMsbString(bin, 4));
    setOpen(false);
  }

  return (
    <div className="relative flex h-full w-full items-center px-2">
      <button
        type="button"
        data-testid={`input-${slotId}-bit-0`}
        aria-label={`${netId} hex keypad (${currentHex})`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-full items-center justify-between rounded-[8px] border border-border-strong bg-surface px-2.5 font-mono text-xs font-medium text-text-primary hover:bg-well cursor-pointer"
      >
        <span>Hex {currentHex}</span>
        <span className="text-[10px] text-text-muted">{toBinaryString(value)}</span>
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        ariaLabel={`${netId} hex keypad`}
        className="top-11 left-0 z-40 grid w-44 grid-cols-4 gap-1 p-1.5"
      >
        {HEX_KEYS.map((hex) => (
          <button
            key={hex}
            type="button"
            data-testid={`hex-keypad-key-${hex}`}
            aria-label={`Set ${netId} to hex ${hex}`}
            onClick={() => selectHex(hex)}
            className={cn(
              'min-h-[36px] rounded-[6px] border font-mono text-xs font-semibold cursor-pointer',
              currentHex === hex
                ? 'border-accent bg-accent text-surface'
                : 'border-border-subtle bg-surface text-text-primary hover:bg-well',
            )}
          >
            {hex}
          </button>
        ))}
      </Popover>
    </div>
  );
}

export interface ConstRailProps {
  readonly slotId: string;
  readonly netId: string;
  readonly width: number;
  readonly value: BitVector;
  readonly onSetBit: (bitIndex: number, value: Bit) => void;
  readonly onSetVector: (vec: BitVector) => void;
}

/** Per-bit 3-state rail (0 -> 1 -> X -> 0). Only input device able to inject 'X'. */
export function ConstRailDevice({
  slotId,
  netId,
  width,
  value,
  onSetBit,
  onSetVector,
}: ConstRailProps) {
  const [fillOpen, setFillOpen] = React.useState(false);
  const indices = Array.from({ length: width }, (_, i) => width - 1 - i);

  function cycleBit(bitIndex: number) {
    const cur = value[bitIndex] ?? 0;
    const next: Bit = cur === 0 ? 1 : cur === 1 ? 'X' : 0;
    onSetBit(bitIndex, next);
  }

  function fillAll(bit: Bit) {
    onSetVector(Object.freeze(Array.from({ length: width }, () => bit)));
    setFillOpen(false);
  }

  if (width === 1) {
    const current = value[0] ?? 0;
    return (
      <div className="flex h-full w-full items-center justify-between gap-1 px-1.5">
        {([0, 1, 'X'] as const).map((b) => (
          <button
            key={String(b)}
            type="button"
            data-testid={`const-rail-set-${String(b)}`}
            aria-label={`Set ${netId} to ${String(b)}`}
            aria-pressed={current === b}
            onClick={() => onSetBit(0, b)}
            className={cn(
              'h-8 flex-1 rounded-[6px] border font-mono text-xs font-semibold cursor-pointer',
              current === b
                ? b === 1
                  ? 'border-sig-1 bg-sig-1 text-surface'
                  : b === 'X'
                    ? 'border-dashed border-sig-x bg-surface text-sig-x'
                    : 'border-border-strong bg-well text-text-primary'
                : 'border-border-subtle bg-surface text-text-muted hover:text-text-primary',
            )}
          >
            {String(b)}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-between gap-1 px-1.5">
      {indices.map((bitIndex) => {
        const bit = value[bitIndex] ?? 0;
        return (
          <button
            key={bitIndex}
            type="button"
            data-testid={`input-${slotId}-bit-${bitIndex}`}
            aria-label={`${netId} bit ${bitIndex} (${String(bit)}) — click to cycle 0, 1, X`}
            onClick={() => cycleBit(bitIndex)}
            className={cn(
              'flex h-10 min-w-[28px] flex-1 flex-col items-center justify-center rounded-[6px] border font-mono text-xs font-semibold l1-tabular cursor-pointer',
              bit === 1
                ? 'border-sig-1 bg-sig-1 text-surface'
                : bit === 'X'
                  ? 'border-dashed border-sig-x bg-surface text-sig-x'
                  : 'border-border-strong bg-surface text-text-primary',
            )}
          >
            <span>{String(bit)}</span>
            <span className="text-[9px] leading-none opacity-75">b{bitIndex}</span>
          </button>
        );
      })}
      <button
        type="button"
        aria-label={`Fill all ${netId} bits`}
        onClick={() => setFillOpen((v) => !v)}
        className="h-10 rounded-[6px] border border-border-subtle bg-surface px-1 font-mono text-[10px] text-text-muted hover:text-text-primary cursor-pointer"
        title="Set all bits to 0, 1, or X"
      >
        All
      </button>
      <Popover
        open={fillOpen}
        onClose={() => setFillOpen(false)}
        ariaLabel={`Set all ${netId} bits`}
        className="top-11 right-0 z-40 flex gap-1 p-1.5"
      >
        {([0, 1, 'X'] as const).map((b) => (
          <button
            key={String(b)}
            type="button"
            data-testid={`const-rail-set-${String(b)}`}
            onClick={() => fillAll(b)}
            className="min-h-[34px] min-w-[34px] rounded-[6px] border border-border-strong bg-surface px-2 font-mono text-xs font-semibold text-text-primary hover:bg-well cursor-pointer"
          >
            {String(b)}
          </button>
        ))}
      </Popover>
    </div>
  );
}

/** Single-bit logic probe pill displaying value + transition arrow (↑, ↓, ~, —). */
export function LogicProbePillDevice({
  netId,
  value,
  prevValue,
}: {
  readonly netId: string;
  readonly value: BitVector;
  readonly prevValue?: BitVector;
}) {
  const cur: Bit = value[0] ?? 'X';
  const prev: Bit | undefined = prevValue?.[0];
  let arrow = '—';
  if (prev !== undefined && prev !== cur) {
    if (prev === 'X' || cur === 'X') arrow = '~';
    else if (prev === 0 && cur === 1) arrow = '↑';
    else if (prev === 1 && cur === 0) arrow = '↓';
  }
  return (
    <div
      aria-label={`${netId} logic probe ${String(cur)}, transition ${arrow}`}
      className="flex h-full w-full items-center justify-center px-2"
    >
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold l1-tabular',
          cur === 1
            ? 'border-sig-1 bg-sig-1 text-surface'
            : cur === 'X'
              ? 'border-dashed border-sig-x bg-surface text-sig-x'
              : 'border-sig-0 bg-surface text-sig-0',
        )}
      >
        <span>{String(cur)}</span>
        <span aria-hidden="true">{arrow}</span>
      </span>
    </div>
  );
}

/** Visual buzzer indicator; audio stays strictly muted unless explicitly toggled on. */
export function BuzzerIndDevice({
  slotId,
  netId,
  value,
  muted,
  onToggleMuted,
}: {
  readonly slotId: string;
  readonly netId: string;
  readonly value: BitVector;
  readonly muted: boolean;
  readonly onToggleMuted: () => void;
}) {
  const high = value[0] === 1;
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  const prevHighRef = React.useRef(high);

  function playChime(ctx: AudioContext) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 440;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  React.useEffect(() => {
    const rising = !prevHighRef.current && high;
    prevHighRef.current = high;
    if (rising && !muted && audioCtxRef.current) {
      try {
        playChime(audioCtxRef.current);
      } catch {
        // Ignore audio errors cleanly.
      }
    }
  }, [high, muted]);

  function handleMuteClick() {
    const nextMuted = !muted;
    if (!nextMuted && typeof window !== 'undefined' && 'AudioContext' in window) {
      try {
        const ctx = audioCtxRef.current ?? new AudioContext();
        audioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        if (high) playChime(ctx);
      } catch {
        // AudioContext unavailable in headless/restricted environment.
      }
    }
    onToggleMuted();
  }

  return (
    <div className="flex h-full w-full items-center justify-between px-2.5">
      <div className="relative flex h-6 w-6 items-center justify-center">
        {high && (
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-ping rounded-full border border-sig-pulse opacity-60"
          />
        )}
        <span
          className={cn(
            'relative h-3.5 w-3.5 rounded-full border',
            high ? 'border-sig-pulse bg-sig-pulse' : 'border-sig-0 bg-well',
          )}
        />
      </div>
      <span className="font-mono text-[11px] text-text-muted">
        {high ? 'ACTIVE' : 'QUIET'}
      </span>
      <button
        type="button"
        data-testid={`buzzer-mute-toggle-${slotId}`}
        aria-label={muted ? `Unmute ${netId} chime` : `Mute ${netId} chime`}
        aria-pressed={!muted}
        onClick={handleMuteClick}
        className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-border-subtle bg-surface text-text-muted hover:text-text-primary cursor-pointer"
      >
        {muted ? (
          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

/** Logic Analyzer Tap badge: adds/removes netId inside the 8-channel TimingStrip list. */
export function TimingTapDevice({
  slotId,
  netId,
  active,
  channelCount,
  onToggleTap,
}: {
  readonly slotId: string;
  readonly netId: string;
  readonly active: boolean;
  readonly channelCount: number;
  readonly onToggleTap: () => boolean;
}) {
  const [fullNotice, setFullNotice] = React.useState(false);

  function handleClick() {
    const ok = onToggleTap();
    setFullNotice(!ok && !active);
  }

  return (
    <div className="flex h-full w-full items-center justify-between gap-1.5 px-2">
      <button
        type="button"
        data-testid={`timing-tap-toggle-${slotId}`}
        aria-pressed={active}
        aria-label={`${active ? 'Remove' : 'Add'} ${netId} in timing strip (${channelCount}/8)`}
        onClick={handleClick}
        className={cn(
          'flex h-8 w-full items-center justify-between rounded-[6px] border px-2 font-mono text-[11px] font-medium cursor-pointer',
          active
            ? 'border-accent bg-accent text-surface'
            : 'border-border-strong bg-surface text-text-primary hover:bg-well',
        )}
      >
        <span>{fullNotice ? 'Max 8 ch' : active ? 'Tapped' : 'Tap'}</span>
        <span>{channelCount}/8</span>
      </button>
    </div>
  );
}
