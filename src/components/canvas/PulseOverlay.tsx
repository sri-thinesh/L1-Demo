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

function samplePolyline(points: readonly LayoutPoint[], t: number): LayoutPoint | null {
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
  const target = Math.max(0, Math.min(1, t)) * total;
  let acc = 0;
  for (let i = 0; i < lengths.length; i += 1) {
    const segLen = lengths[i]!;
    if (acc + segLen >= target) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const localT = segLen === 0 ? 0 : (target - acc) / segLen;
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
      };
    }
    acc += segLen;
  }
  return points[points.length - 1] ?? null;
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

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewBox.w * dpr);
    canvas.height = Math.round(viewBox.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const activeWires = wires.filter((w) => activeNets.has(w.netId));
    const pulseColor =
      getComputedStyle(document.documentElement).getPropertyValue('--sig-pulse').trim() ||
      '#00825f';

    const drawBeads = (phase: number) => {
      ctx.clearRect(0, 0, viewBox.w, viewBox.h);
      if (reducedMotion || activeWires.length === 0) return;

      ctx.fillStyle = pulseColor;

      for (const wire of activeWires) {
        const pt = samplePolyline(wire.points, phase);
        if (!pt) continue;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (!playing || reducedMotion || activeWires.length === 0) {
      if (activeWires.length > 0 && !reducedMotion && tickIndex > 0) {
        drawBeads(0.65);
      } else {
        ctx.clearRect(0, 0, viewBox.w, viewBox.h);
      }
      return;
    }

    let rafId: number | null = null;
    let start = performance.now();

    const frame = (now: number) => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      const elapsed = now - start;
      const phase = (elapsed % 900) / 900;
      drawBeads(phase);
      rafId = window.requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && rafId === null) {
        start = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeNets, playing, tickIndex, viewBox.h, viewBox.w, wires]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="pulse-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
