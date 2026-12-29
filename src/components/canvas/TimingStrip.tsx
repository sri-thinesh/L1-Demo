'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { toHexString } from '@/content/registry';
import type { NetSnapshot } from '@/content/registry';
import { Button } from '@/components/ui/Button';

export interface TimingStripProps {
  readonly open: boolean;
  readonly channels: readonly string[];
  readonly history: readonly NetSnapshot[];
  readonly onClose: () => void;
}

const MAX_CHANNELS = 8;
const MAX_SAMPLES = 64;
const LABEL_COL_W = 84;
const STRIP_H = 116; // inside 160 px drawer after 44 px header

/**
 * Collapsible Canvas 2D rolling digital logic analyzer (160 px height).
 * Redraws strictly on channel or history changes — zero idle rAF loops.
 */
export function TimingStrip({ open, channels, history, onClose }: TimingStripProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [themeRevision, setThemeRevision] = React.useState(0);
  const visibleChannels = React.useMemo(
    () => channels.slice(0, MAX_CHANNELS),
    [channels],
  );
  const visibleHistory = React.useMemo(() => history.slice(-MAX_SAMPLES), [history]);

  React.useEffect(() => {
    if (!open || typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      setThemeRevision((r) => r + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    const cssW = Math.max(320, parent ? parent.clientWidth : 900);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(STRIP_H * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${STRIP_H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cs = getComputedStyle(document.documentElement);
    const colBg = cs.getPropertyValue('--surface').trim() || '#ffffff';
    const colSubtle = cs.getPropertyValue('--border-subtle').trim() || '#e2e2dd';
    const colText = cs.getPropertyValue('--text-primary').trim() || '#18181b';
    const colMuted = cs.getPropertyValue('--text-muted').trim() || '#5b616a';
    const colSig0 = cs.getPropertyValue('--sig-0').trim() || '#6b7280';
    const colSig1 = cs.getPropertyValue('--sig-1').trim() || '#0072b2';
    const colSigX = cs.getPropertyValue('--sig-x').trim() || '#b45309';

    ctx.fillStyle = colBg;
    ctx.fillRect(0, 0, cssW, STRIP_H);

    const rows = Math.max(1, visibleChannels.length);
    const rowH = STRIP_H / rows;
    const waveX0 = LABEL_COL_W;
    const waveW = Math.max(1, cssW - waveX0 - 8);
    const samples = visibleHistory.length;
    const slotW = samples > 0 ? waveW / Math.max(samples, 12) : 20;

    // Channel label divider
    ctx.strokeStyle = colSubtle;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(waveX0 - 4, 0);
    ctx.lineTo(waveX0 - 4, STRIP_H);
    ctx.stroke();

    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';

    visibleChannels.forEach((netId, rIdx) => {
      const yTop = rIdx * rowH;
      const yMid = yTop + rowH / 2;
      const yHi = yTop + Math.max(3, rowH * 0.22);
      const yLo = yTop + rowH - Math.max(3, rowH * 0.22);

      // Subtle row separator
      if (rIdx > 0) {
        ctx.strokeStyle = colSubtle;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, yTop);
        ctx.lineTo(cssW, yTop);
        ctx.stroke();
      }

      ctx.fillStyle = colText;
      ctx.fillText(netId.slice(0, 10), 8, yMid);

      if (samples === 0) return;
      const firstVec = visibleHistory[0]?.[netId];
      const isBus = (firstVec?.length ?? 1) > 1;

      if (!isBus) {
        let prevY: number | null = null;
        for (let i = 0; i < samples; i += 1) {
          const vec = visibleHistory[i]?.[netId];
          const bit = vec?.[0] ?? 'X';
          const x0 = waveX0 + i * slotW;
          const x1 = x0 + slotW;
          if (bit === 'X') {
            ctx.fillStyle = colSigX;
            ctx.globalAlpha = 0.2;
            ctx.fillRect(x0, yHi, slotW, yLo - yHi);
            ctx.globalAlpha = 1;
            prevY = null;
            continue;
          }
          const y = bit === 1 ? yHi : yLo;
          ctx.strokeStyle = bit === 1 ? colSig1 : colSig0;
          ctx.lineWidth = bit === 1 ? 2 : 1.5;
          ctx.beginPath();
          if (prevY !== null && prevY !== y) {
            ctx.moveTo(x0, prevY);
            ctx.lineTo(x0, y);
          } else {
            ctx.moveTo(x0, y);
          }
          ctx.lineTo(x1, y);
          ctx.stroke();
          prevY = y;
        }
      } else {
        // Multi-bit bus ribbon segments grouped by equal hex label
        let segStart = 0;
        for (let i = 0; i <= samples; i += 1) {
          const prevVec = i > 0 ? visibleHistory[i - 1]?.[netId] : undefined;
          const curVec = i < samples ? visibleHistory[i]?.[netId] : undefined;
          const prevHex = prevVec ? toHexString(prevVec) : '';
          const curHex = curVec ? toHexString(curVec) : '';
          if (i > 0 && (i === samples || curHex !== prevHex)) {
            const x0 = waveX0 + segStart * slotW;
            const x1 = waveX0 + i * slotW;
            const hasX = prevHex === 'X';
            ctx.strokeStyle = hasX ? colSigX : colSig1;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x0 + 0.5, yHi, Math.max(1, x1 - x0 - 1), yLo - yHi);
            if (x1 - x0 >= 18 && rowH >= 14) {
              ctx.fillStyle = hasX ? colSigX : colMuted;
              ctx.fillText(prevHex, x0 + 4, yMid);
            }
            segStart = i;
          }
        }
      }
    });
  }, [open, themeRevision, visibleChannels, visibleHistory]);

  if (!open) return null;

  return (
    <aside
      aria-label="Timing strip logic analyzer"
      data-testid="timing-strip"
      data-channel-count={visibleChannels.length}
      data-history-length={visibleHistory.length}
      className="fixed right-3 bottom-[68px] left-3 z-30 flex h-[160px] flex-col overflow-hidden rounded-[12px] border border-border-subtle bg-surface sm:right-4 sm:left-4"
    >
      <div className="flex h-[44px] shrink-0 items-center justify-between border-b border-border-subtle pl-3 pr-0.5 text-xs">
        <div className="flex items-center gap-3 font-mono text-[11px] l1-tabular">
          <span className="font-sans font-semibold text-text-primary">Timing Strip</span>
          <span className="text-text-muted">{visibleChannels.length}/8 ch</span>
          <span className="text-text-muted">{visibleHistory.length}/64 samples</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close timing strip"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-[116px] w-full" />
      </div>
    </aside>
  );
}
