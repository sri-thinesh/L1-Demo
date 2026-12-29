'use client';

import * as React from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  computeCausalCone,
  computeSettledDiff,
  evaluateCmosGate,
  getCircuitEngine,
  toBinaryString,
} from '@/content/registry';
import type { CircuitDef } from '@/content/registry';
import { SlotOverlayItem } from '@/components/devices';
import { PinnedProbesDrawer } from '@/components/inspector/PinnedProbesDrawer';
import { ProbeTooltip } from '@/components/inspector/ProbeTooltip';
import { Button } from '@/components/ui/Button';
import { useWorkspaceStore } from '@/store/workspace-store';
import { CmosXrayView } from './CmosXrayView';
import { PulseOverlay } from './PulseOverlay';
import { SchematicView } from './SchematicView';
import { SystemView } from './SystemView';

export interface CircuitStageProps {
  readonly circuit: CircuitDef;
}

const SUMMARY_NETS = ['ALU_OUT', 'RES_REG', 'FLAGS', 'FLAG_C', 'FLAG_Z'] as const;

export function CircuitStage({ circuit }: CircuitStageProps) {
  const inputValues = useWorkspaceStore((s) => s.inputValues);
  const currentRun = useWorkspaceStore((s) => s.currentRun);
  const prevSettledSnapshot = useWorkspaceStore((s) => s.prevSettledSnapshot);
  const slotDevices = useWorkspaceStore((s) => s.slotDevices);
  const viewMode = useWorkspaceStore((s) => s.viewMode);
  const zoomPath = useWorkspaceStore((s) => s.zoomPath);
  const xrayGate = useWorkspaceStore((s) => s.xrayGate);
  const xrayInputs = useWorkspaceStore((s) => s.xrayInputs);
  const playback = useWorkspaceStore((s) => s.playback);
  const selectedCausalNet = useWorkspaceStore((s) => s.selectedCausalNet);
  const diffEnabled = useWorkspaceStore((s) => s.diffEnabled);
  const pinnedProbes = useWorkspaceStore((s) => s.pinnedProbes);
  const timingChannels = useWorkspaceStore((s) => s.timingChannels);
  const openDrawer = useWorkspaceStore((s) => s.openDrawer);
  const muted = useWorkspaceStore((s) => s.muted);

  const toggleInputBit = useWorkspaceStore((s) => s.toggleInputBit);
  const setInputBit = useWorkspaceStore((s) => s.setInputBit);
  const setInputVector = useWorkspaceStore((s) => s.setInputVector);
  const setSlotDevice = useWorkspaceStore((s) => s.setSlotDevice);
  const pulseResetButton = useWorkspaceStore((s) => s.pulseResetButton);
  const stepClockCycle = useWorkspaceStore((s) => s.stepClockCycle);
  const toggleClockHalfEdge = useWorkspaceStore((s) => s.toggleClockHalfEdge);
  const setClockAutoRun = useWorkspaceStore((s) => s.setClockAutoRun);
  const zoomInto = useWorkspaceStore((s) => s.zoomInto);
  const setXrayGate = useWorkspaceStore((s) => s.setXrayGate);
  const cycleXrayInput = useWorkspaceStore((s) => s.cycleXrayInput);
  const setSelectedCausalNet = useWorkspaceStore((s) => s.setSelectedCausalNet);
  const pinProbe = useWorkspaceStore((s) => s.pinProbe);
  const unpinProbe = useWorkspaceStore((s) => s.unpinProbe);
  const toggleTimingChannel = useWorkspaceStore((s) => s.toggleTimingChannel);
  const setOpenDrawer = useWorkspaceStore((s) => s.setOpenDrawer);
  const setMuted = useWorkspaceStore((s) => s.setMuted);

  const [zoomScale, setZoomScale] = React.useState(1);
  const [hoverInfo, setHoverInfo] = React.useState<{
    netId: string;
    x: number;
    y: number;
  } | null>(null);
  const [probeCapNotice, setProbeCapNotice] = React.useState(false);

  const snapshot =
    currentRun.snapshots[playback.tickIndex] ??
    currentRun.snapshots[currentRun.maxTick] ??
    prevSettledSnapshot;

  const settledSnapshot = currentRun.snapshots[currentRun.maxTick] ?? snapshot;

  const changedNets = React.useMemo(
    () => computeSettledDiff(prevSettledSnapshot, settledSnapshot),
    [prevSettledSnapshot, settledSnapshot],
  );

  const activeNets = React.useMemo(() => {
    const set = new Set<string>();
    for (const ev of currentRun.events) {
      if (ev.tick === playback.tickIndex) set.add(ev.netId);
    }
    return set;
  }, [currentRun.events, playback.tickIndex]);

  const causalCone = React.useMemo(() => {
    if (!selectedCausalNet) return null;
    const engine = getCircuitEngine(circuit.id);
    if (!engine) return null;
    const [netId, bitStr] = selectedCausalNet.split(':');
    if (!netId) return null;
    const bitIndex = bitStr !== undefined ? Number(bitStr) : undefined;
    return computeCausalCone(engine, netId, bitIndex);
  }, [circuit.id, selectedCausalNet]);

  const xrayEvaluation = React.useMemo(() => {
    const arity = xrayGate === 'NOT' ? 1 : 2;
    const normalized = Array.from({ length: arity }, (_, i) => xrayInputs[i] ?? 0);
    return evaluateCmosGate(xrayGate, normalized);
  }, [xrayGate, xrayInputs]);

  const simSummary = React.useMemo(() => {
    const outputs: Record<string, string> = {};
    for (const netId of SUMMARY_NETS) {
      const vec = snapshot[netId];
      outputs[netId] = vec ? toBinaryString(vec) : '';
    }
    const clkBit = inputValues['CLK']?.[0];
    const rstBit = inputValues['RST']?.[0];
    const modeBit = inputValues['REG_MODE']?.[0];
    return JSON.stringify({
      circuitId: circuit.id,
      viewMode,
      zoomPath,
      tickIndex: playback.tickIndex,
      maxTick: currentRun.maxTick,
      settled: currentRun.settled,
      clk: clkBit === 'X' ? 'X' : clkBit === 1 ? '1' : '0',
      rst: rstBit === 'X' ? 'X' : rstBit === 1 ? '1' : '0',
      regMode: modeBit === 'X' ? 'X' : modeBit === 1 ? '1' : '0',
      outputs,
      changedNetsCount: changedNets.size,
      causalNet: selectedCausalNet,
      diffEnabled,
      ...(viewMode === 'xray'
        ? {
            xray: {
              gate: xrayEvaluation.gateType,
              inputs: xrayEvaluation.inputs,
              output: xrayEvaluation.output,
              pullup: xrayEvaluation.pullupPath,
              pulldown: xrayEvaluation.pulldownPath,
              contention: xrayEvaluation.contention,
              floating: xrayEvaluation.floating,
            },
          }
        : {}),
    });
  }, [
    changedNets.size,
    circuit.id,
    currentRun.maxTick,
    currentRun.settled,
    diffEnabled,
    inputValues,
    playback.tickIndex,
    selectedCausalNet,
    snapshot,
    viewMode,
    xrayEvaluation,
    zoomPath,
  ]);

  const activeSubCircuitId = viewMode === 'schematic' ? zoomPath[0] : undefined;
  const activeSubCircuit = activeSubCircuitId
    ? circuit.subCircuits.find((s) => s.id === activeSubCircuitId)
    : undefined;
  const activeLayout =
    viewMode === 'schematic'
      ? (activeSubCircuit?.layout ?? circuit.layouts.schematic)
      : circuit.layouts.system;
  const { w, h } = activeLayout.viewBox;

  const lastChangedTick = React.useMemo(() => {
    if (!hoverInfo) return null;
    let tick: number | null = null;
    for (const ev of currentRun.events) {
      if (ev.netId === hoverInfo.netId && ev.tick <= playback.tickIndex) {
        tick = ev.tick;
      }
    }
    return tick;
  }, [currentRun.events, hoverInfo, playback.tickIndex]);

  function handleHoverNet(netId: string | null, x: number, y: number) {
    if (!netId) {
      setHoverInfo(null);
      return;
    }
    setHoverInfo({ netId, x, y });
  }

  function handlePinNet(netId: string) {
    const ok = pinProbe(netId);
    if (!ok && !pinnedProbes.includes(netId)) {
      setProbeCapNotice(true);
      if (openDrawer !== 'inspector') {
        setOpenDrawer('inspector');
      }
      return;
    }
    setProbeCapNotice(false);
    if (openDrawer !== 'inspector') {
      setOpenDrawer('inspector');
    }
  }

  return (
    <section
      aria-label={`${circuit.name} stage`}
      data-sim-summary={simSummary}
      className="l1-dot-grid relative flex min-h-0 w-full flex-1 items-center overflow-auto px-2 pt-2 pb-28 sm:justify-center sm:px-4 sm:pb-20"
    >
      {selectedCausalNet && (
        <div
          data-testid="causal-active"
          className="fixed top-[60px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-[8px] border border-accent bg-surface px-3 py-1 font-mono text-xs text-text-primary"
        >
          <span>Causal cone: {selectedCausalNet}</span>
          <button
            type="button"
            onClick={() => setSelectedCausalNet(selectedCausalNet)}
            className="text-accent hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}
      {viewMode === 'system' || viewMode === 'schematic' ? (
        <div
          className="relative w-[980px] shrink-0 origin-left transition-transform duration-150 ease-out md:w-full md:max-w-[1200px] md:origin-center"
          style={{
            aspectRatio: `${w} / ${h}`,
            transform: `scale(${zoomScale})`,
          }}
        >
          {viewMode === 'system' ? (
            <SystemView
              circuit={circuit}
              snapshot={snapshot}
              changedNets={changedNets}
              causalCone={causalCone}
              diffEnabled={diffEnabled}
              onZoomNode={zoomInto}
              onHoverNet={handleHoverNet}
              onPinNet={handlePinNet}
            />
          ) : (
            <SchematicView
              circuit={circuit}
              subCircuitId={activeSubCircuitId}
              snapshot={snapshot}
              changedNets={changedNets}
              causalCone={causalCone}
              diffEnabled={diffEnabled}
              onZoomNode={zoomInto}
              onHoverNet={handleHoverNet}
              onPinNet={handlePinNet}
            />
          )}
          <PulseOverlay
            viewBox={activeLayout.viewBox}
            wires={activeLayout.wires}
            activeNets={activeNets}
            playing={playback.playing}
            tickIndex={playback.tickIndex}
          />
          {viewMode === 'system' && (
            <div className="pointer-events-none absolute inset-0 z-10">
              {circuit.slots.map((slot) => {
                const rect = circuit.layouts.system.slots[slot.id];
                if (!rect) return null;
                const value =
                  slot.direction === 'input'
                    ? (inputValues[slot.netId] ?? snapshot[slot.netId])
                    : snapshot[slot.netId];
                if (!value) return null;
                const deviceId = slotDevices[slot.id] ?? slot.defaultDevice;
                return (
                  <SlotOverlayItem
                    key={slot.id}
                    slot={slot}
                    rect={rect}
                    viewBox={circuit.layouts.system.viewBox}
                    deviceId={deviceId}
                    value={value}
                    prevValue={prevSettledSnapshot[slot.netId]}
                    muted={muted}
                    onToggleMuted={() => setMuted(!muted)}
                    timingActive={timingChannels.includes(slot.netId)}
                    timingChannelCount={timingChannels.length}
                    onToggleTimingTap={toggleTimingChannel}
                    onToggleBit={toggleInputBit}
                    onSetBit={setInputBit}
                    onSetVector={setInputVector}
                    onSelectDevice={setSlotDevice}
                    onPushReset={pulseResetButton}
                    onClockStep={() => stepClockCycle()}
                    onClockHalfEdge={toggleClockHalfEdge}
                    autoRun={playback.autoRun}
                    onToggleAutoRun={() => setClockAutoRun(!playback.autoRun)}
                    onSelectCausalBit={setSelectedCausalNet}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <CmosXrayView
          gateType={xrayGate}
          inputs={xrayEvaluation.inputs}
          evaluation={xrayEvaluation}
          onSelectGate={setXrayGate}
          onCycleInput={cycleXrayInput}
        />
      )}

      <ProbeTooltip
        netId={hoverInfo?.netId ?? null}
        value={hoverInfo ? snapshot[hoverInfo.netId] : undefined}
        lastChangedTick={lastChangedTick}
        x={hoverInfo?.x ?? 0}
        y={hoverInfo?.y ?? 0}
      />

      <PinnedProbesDrawer
        open={openDrawer === 'inspector'}
        pinnedProbes={pinnedProbes}
        snapshot={snapshot}
        capNotice={probeCapNotice}
        onUnpin={(netId) => {
          setProbeCapNotice(false);
          unpinProbe(netId);
        }}
        onClose={() => setOpenDrawer('inspector')}
      />

      {/* Corner zoom controls */}
      <div className="fixed right-3 bottom-[68px] z-20 flex items-center gap-0.5 rounded-[10px] border border-border-subtle bg-surface p-0.5 sm:right-4 sm:bottom-4 sm:gap-1 sm:p-1">
        <Button
          variant="ghost"
          size="icon"
          data-testid="zoom-out"
          aria-label="Zoom out"
          onClick={() =>
            setZoomScale((s) => Math.max(0.6, Math.round((s - 0.15) * 100) / 100))
          }
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          data-testid="zoom-fit"
          aria-label="Reset zoom to 100%"
          onClick={() => setZoomScale(1)}
          className="font-mono text-xs l1-tabular"
        >
          {Math.round(zoomScale * 100)}%
        </Button>
        <Button
          variant="ghost"
          size="icon"
          data-testid="zoom-in"
          aria-label="Zoom in"
          onClick={() =>
            setZoomScale((s) => Math.min(2, Math.round((s + 0.15) * 100) / 100))
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
}
