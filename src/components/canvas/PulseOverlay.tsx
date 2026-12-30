'use client';

import * as React from 'react';
import type { LayoutPoint, LayoutWirePath } from '@/content/registry';

export interface PulseOverlayProps {
  readonly viewBox: { readonly w: number; readonly h: number };
  readonly wires: readonly LayoutWirePath[];
  readonly activeNets: ReadonlySet<string>;
  readonly playing: boolean;
  readonly tickIndex: number;
}

interface PreparedWire {
  readonly points: readonly LayoutPoint[];
  readonly lengths: readonly number[];
  readonly total: number;
}

function prepareWire(points: readonly LayoutPoint[]): PreparedWire | null {
  if (points.length < 2) return null;
  let total = 0;
  const lengths: number[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    lengths.push(len);
    total += len;
  }
  if (total === 0) return null;
  return { points, lengths, total };
}

function samplePreparedWire(wire: PreparedWire, t: number): LayoutPoint | null {
  const target = Math.max(0, Math.min(1, t)) * wire.total;
  let acc = 0;
  for (let i = 0; i < wire.lengths.length; i += 1) {
    const segLen = wire.lengths[i]!;
    if (acc + segLen >= target) {
      const a = wire.points[i]!;
      const b = wire.points[i + 1]!;
      const localT = segLen === 0 ? 0 : (target - acc) / segLen;
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
      };
    }
    acc += segLen;
  }
  return wire.points[wire.points.length - 1] ?? null;
}

/**
 * HiDPI Canvas 2D traveling pulse bead overlay.
 * Runs requestAnimationFrame only while playback is active, tab is visible,
 * and prefers-reduced-motion is not set.
 */
export function PulseOverlay({
  viewBox,
  wires,
  activeNets,
  playing,
  tickIndex,
}: PulseOverlayProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const backingRef = React.useRef<{ w: number; h: number; dpr: number } | null>(null);
  const [themeRevision, setThemeRevision] = React.useState(0);

  React.useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      setThemeRevision((r) => r + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prev = backingRef.current;
    if (!prev || prev.w !== viewBox.w || prev.h !== viewBox.h || prev.dpr !== dpr) {
      canvas.width = Math.round(viewBox.w * dpr);
      canvas.height = Math.round(viewBox.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      backingRef.current = { w: viewBox.w, h: viewBox.h, dpr };
    }

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = mq?.matches ?? false;

    const preparedWires: PreparedWire[] = [];
    for (const wire of wires) {
      if (!activeNets.has(wire.netId)) continue;
      const prepared = prepareWire(wire.points);
      if (prepared) preparedWires.push(prepared);
    }

    const pulseColor =
      getComputedStyle(document.documentElement).getPropertyValue('--sig-pulse').trim() ||
      '#00825f';

    const drawBeads = (phase: number) => {
      ctx.clearRect(0, 0, viewBox.w, viewBox.h);
      if (reducedMotion || preparedWires.length === 0) return;

      ctx.fillStyle = pulseColor;
      for (const wire of preparedWires) {
        const pt = samplePreparedWire(wire, phase);
        if (!pt) continue;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawStatic = () => {
      if (preparedWires.length > 0 && !reducedMotion && tickIndex > 0) {
        drawBeads(0.65);
      } else {
        ctx.clearRect(0, 0, viewBox.w, viewBox.h);
      }
    };

    let rafId: number | null = null;
    let start = performance.now();

    const frame = (now: number) => {
      if (document.hidden || reducedMotion) {
        rafId = null;
        if (reducedMotion) ctx.clearRect(0, 0, viewBox.w, viewBox.h);
        return;
      }
      const elapsed = now - start;
      const phase = (elapsed % 900) / 900;
      drawBeads(phase);
      rafId = window.requestAnimationFrame(frame);
    };

    const startIfActive = () => {
      if (!playing || reducedMotion || preparedWires.length === 0) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        drawStatic();
        return;
      }
      if (rafId === null && !document.hidden) {
        start = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };

    const onVisibility = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden) {
        startIfActive();
      }
    };

    const onMotionChange = () => {
      reducedMotion = mq?.matches ?? false;
      startIfActive();
    };

    startIfActive();
    document.addEventListener('visibilitychange', onVisibility);
    mq?.addEventListener('change', onMotionChange);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      mq?.removeEventListener('change', onMotionChange);
    };
  }, [activeNets, playing, themeRevision, tickIndex, viewBox.h, viewBox.w, wires]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="pulse-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
