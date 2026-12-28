'use client';

import * as React from 'react';
import { Activity, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { CLOCK_RATE_OPTIONS } from '@/content/registry';
import type { ClockRateHz } from '@/content/registry';
import { formatFrequency, formatTickLabel } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { useWorkspaceStore } from '@/store/workspace-store';

export function PlaybackBar() {
  const playback = useWorkspaceStore((s) => s.playback);
  const maxTick = useWorkspaceStore((s) => s.currentRun.maxTick);
  const stepTick = useWorkspaceStore((s) => s.stepTick);
  const resetTicks = useWorkspaceStore((s) => s.resetTicks);
  const setPlaybackPlaying = useWorkspaceStore((s) => s.setPlaybackPlaying);
  const setClockHz = useWorkspaceStore((s) => s.setClockHz);
  const stepClockCycle = useWorkspaceStore((s) => s.stepClockCycle);

  // Advance propagation ticks smoothly while playback.playing is active.
  React.useEffect(() => {
    if (!playback.playing) return;
    const intervalMs = Math.max(120, Math.round(400 / playback.clockHz));
    const id = window.setInterval(() => {
      const state = useWorkspaceStore.getState();
      if (state.playback.tickIndex >= state.currentRun.maxTick) {
        state.setPlaybackPlaying(false);
        return;
      }
      state.stepTick();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playback.clockHz, playback.playing]);

  // Trigger periodic rising clock edges while Clock Generator Run is active.
  React.useEffect(() => {
    if (!playback.autoRun) return;
    const intervalMs = Math.max(250, Math.round(1000 / playback.clockHz));
    const id = window.setInterval(() => {
      if (document.hidden) return;
      useWorkspaceStore.getState().stepClockCycle();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playback.autoRun, playback.clockHz]);

  function handlePlayPause() {
    if (playback.playing) {
      setPlaybackPlaying(false);
      return;
    }
    if (playback.tickIndex >= maxTick && maxTick > 0) {
      resetTicks();
    }
    setPlaybackPlaying(true);
  }

  return (
    <nav
      aria-label="Simulation playback"
      className="fixed bottom-4 left-1/2 z-20 flex min-h-[44px] max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-[12px] border border-border-subtle bg-surface px-1.5 py-0.5 sm:gap-1 sm:px-2"
    >
      <Button
        variant="ghost"
        size="icon"
        data-testid="tick-reset"
        aria-label="Reset ticks to 0"
        title="Reset ticks"
        onClick={resetTicks}
        className="min-h-[44px] min-w-[44px]"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        data-testid="tick-step"
        aria-label="Step one tick"
        title="Step tick"
        onClick={stepTick}
        className="min-h-[44px] min-w-[44px]"
      >
        <StepForward className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        data-testid="clock-play"
        aria-label={playback.playing ? 'Pause playback' : 'Play ticks'}
        aria-pressed={playback.playing}
        title={playback.playing ? 'Pause' : 'Play'}
        onClick={handlePlayPause}
        className="min-h-[44px] min-w-[44px]"
      >
        {playback.playing ? (
          <Pause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Play className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>
      <Button
        variant="default"
        size="sm"
        data-testid="clock-step"
        aria-label="Step one rising clock edge"
        onClick={() => stepClockCycle()}
        className="min-h-[44px] px-2.5 text-xs"
      >
        <Activity className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Clock</span>
      </Button>
      <label className="sr-only" htmlFor="l1-clock-rate">
        Clock rate
      </label>
      <select
        id="l1-clock-rate"
        data-testid="clock-rate-select"
        value={playback.clockHz}
        onChange={(e) => setClockHz(Number(e.target.value) as ClockRateHz)}
        aria-label="Clock frequency"
        className="min-h-[44px] rounded-[8px] border border-border-subtle bg-surface px-1.5 font-mono text-xs text-text-primary l1-tabular cursor-pointer"
      >
        {CLOCK_RATE_OPTIONS.map((hz) => (
          <option key={hz} value={hz}>
            {formatFrequency(hz)}
          </option>
        ))}
      </select>
      <span
        data-testid="tick-readout"
        aria-live="polite"
        className="px-2 font-mono text-xs whitespace-nowrap text-text-muted l1-tabular"
      >
        {formatTickLabel(playback.tickIndex, maxTick)}
      </span>
    </nav>
  );
}
