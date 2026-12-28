import { cloneVector, hasUnknown, vectorsEqual } from '../core/logic3';
import type {
  BitVector,
  CircuitEngineDef,
  ClockEdge,
  GateEvent,
  GenericRegisterMap,
  NetSnapshot,
  NodeDef,
  RegisterState,
  SimulationRun,
  SimulationWarning,
} from '../core/types';

export const MAX_TICKS_PER_STEP = 128;
export const MAX_ZERO_DELAY_ITERATIONS = 64;

interface PendingWrite {
  readonly nodeId: string;
  readonly netId: string;
  readonly nextValue: BitVector;
}

function freezeSnapshot(state: Record<string, BitVector>): NetSnapshot {
  const copy: Record<string, BitVector> = {};
  for (const [k, v] of Object.entries(state)) {
    copy[k] = cloneVector(v);
  }
  return Object.freeze(copy);
}

function buildFanoutMap(nodes: readonly NodeDef[]): Map<string, NodeDef[]> {
  const fanout = new Map<string, NodeDef[]>();
  const sortedNodes = [...nodes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const node of sortedNodes) {
    for (const netId of node.inputs) {
      let list = fanout.get(netId);
      if (!list) {
        list = [];
        fanout.set(netId, list);
      }
      if (!list.includes(node)) list.push(node);
    }
  }
  return fanout;
}

function getNextScheduledTick(
  queue: Map<number, string[]>,
  staged: Map<number, PendingWrite[]>,
): number | null {
  let minTick: number | null = null;
  for (const t of queue.keys()) {
    if (minTick === null || t < minTick) minTick = t;
  }
  for (const t of staged.keys()) {
    if (minTick === null || t < minTick) minTick = t;
  }
  return minTick;
}

/** Deterministic two-phase event-driven 3-state scheduler. */
export function runEventScheduler(
  circuit: CircuitEngineDef,
  prevSettled: NetSnapshot,
  prevRegisters: GenericRegisterMap,
  nextInputs: Readonly<Record<string, BitVector>>,
  clockEdge: ClockEdge,
): SimulationRun {
  const fanout = buildFanoutMap(circuit.nodes);
  const nodeById = new Map(circuit.nodes.map((n) => [n.id, n]));
  const current: Record<string, BitVector> = {};
  for (const [netId, vec] of Object.entries(prevSettled)) {
    current[netId] = cloneVector(vec);
  }

  const changedAtT0 = new Set<string>();
  for (const [netId, nextVec] of Object.entries(nextInputs)) {
    const prevVec = current[netId];
    if (!prevVec || !vectorsEqual(prevVec, nextVec)) {
      changedAtT0.add(netId);
    }
    current[netId] = cloneVector(nextVec);
  }

  for (const regId of circuit.registerIds) {
    const regVec = prevRegisters[regId];
    if (regVec) current[regId] = cloneVector(regVec);
  }

  const events: GateEvent[] = [];
  const warnings: SimulationWarning[] = [];
  const snapshots: NetSnapshot[] = [];
  const queue = new Map<number, string[]>();
  const queuedSet = new Map<number, Set<string>>();
  const stagedRegWrites = new Map<number, PendingWrite[]>();

  let settled = true;
  let lastChangedTick = 0;

  function enqueue(tick: number, nodeId: string): void {
    let set = queuedSet.get(tick);
    if (!set) {
      set = new Set<string>();
      queuedSet.set(tick, set);
      queue.set(tick, []);
    }
    if (set.has(nodeId)) return;
    set.add(nodeId);
    queue.get(tick)!.push(nodeId);
  }

  function settleZeroDelay(tick: number, changedSet: Set<string>): boolean {
    let frontier = new Set<string>(changedSet);
    let iterations = 0;
    while (frontier.size > 0) {
      iterations += 1;
      if (iterations > MAX_ZERO_DELAY_ITERATIONS) {
        return false;
      }
      const toRun = new Set<string>();
      for (const netId of frontier) {
        const targets = fanout.get(netId);
        if (!targets) continue;
        for (const node of targets) {
          if (node.kind !== 'register' && node.delayTicks === 0) {
            toRun.add(node.id);
          }
        }
      }
      if (toRun.size === 0) break;

      const sortedIds = [...toRun].sort();
      const preWave = freezeSnapshot(current);
      const pending: PendingWrite[] = [];
      for (const nodeId of sortedIds) {
        const evaluator = circuit.evaluators[nodeId];
        if (!evaluator) {
          throw new Error(`Missing evaluator for node '${nodeId}'.`);
        }
        const outputs = evaluator({
          snapshot: preWave,
          prevRegisters,
          nextInputs,
          clockEdge,
          tick,
        });
        for (const [netId, nextValue] of Object.entries(outputs)) {
          pending.push({ nodeId, netId, nextValue });
        }
      }

      const nextFrontier = new Set<string>();
      for (const write of pending) {
        const prevValue = current[write.netId];
        if (!prevValue || !vectorsEqual(prevValue, write.nextValue)) {
          const frozenNext = cloneVector(write.nextValue);
          events.push({
            tick,
            nodeId: write.nodeId,
            netId: write.netId,
            prevValue: prevValue ?? frozenNext,
            nextValue: frozenNext,
          });
          current[write.netId] = frozenNext;
          changedSet.add(write.netId);
          nextFrontier.add(write.netId);
          lastChangedTick = tick;
        }
      }
      frontier = nextFrontier;
    }
    return true;
  }

  function scheduleDelayedFanout(
    fromTick: number,
    changedSet: ReadonlySet<string>,
  ): void {
    for (const netId of changedSet) {
      const targets = fanout.get(netId);
      if (!targets) continue;
      for (const node of targets) {
        if (node.kind !== 'register' && node.delayTicks > 0) {
          enqueue(fromTick + node.delayTicks, node.id);
        }
      }
    }
  }

  // t = 0: zero-delay settle, then schedule delayed fanout, then stage registers once.
  if (!settleZeroDelay(0, changedAtT0)) {
    settled = false;
    warnings.push('oscillation-cap-hit');
    snapshots.push(freezeSnapshot(current));
  } else {
    scheduleDelayedFanout(0, changedAtT0);

    const rstBit = current['RST']?.[0] ?? 0;
    if (rstBit === 1 || rstBit === 'X' || clockEdge === 'rising') {
      const preEdgeSnapshot = freezeSnapshot(current);
      const regNodes = circuit.nodes
        .filter((n) => n.kind === 'register')
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      for (const regNode of regNodes) {
        const evaluator = circuit.evaluators[regNode.id];
        if (!evaluator) {
          throw new Error(`Missing evaluator for register '${regNode.id}'.`);
        }
        const outputs = evaluator({
          snapshot: preEdgeSnapshot,
          prevRegisters,
          nextInputs,
          clockEdge,
          tick: 0,
        });
        const targetTick = Math.max(1, regNode.delayTicks);
        let list = stagedRegWrites.get(targetTick);
        if (!list) {
          list = [];
          stagedRegWrites.set(targetTick, list);
        }
        for (const [netId, nextValue] of Object.entries(outputs)) {
          list.push({ nodeId: regNode.id, netId, nextValue });
        }
      }
    }

    snapshots.push(freezeSnapshot(current));

    let prevTick = 0;
    while (true) {
      const t = getNextScheduledTick(queue, stagedRegWrites);
      if (t === null) break;
      if (t > MAX_TICKS_PER_STEP) {
        for (let k = prevTick + 1; k <= MAX_TICKS_PER_STEP; k += 1) {
          snapshots[k] = snapshots[k - 1]!;
        }
        settled = false;
        warnings.push('oscillation-cap-hit');
        break;
      }

      for (let k = prevTick + 1; k < t; k += 1) {
        snapshots[k] = snapshots[k - 1]!;
      }

      // Phase 1: evaluate queued nodes against immutable pre-tick snapshot
      const preTick = freezeSnapshot(current);
      const nodeIds = queue.get(t) ?? [];
      const pendingWrites: PendingWrite[] = [...(stagedRegWrites.get(t) ?? [])];
      queue.delete(t);
      queuedSet.delete(t);
      stagedRegWrites.delete(t);

      for (const nodeId of nodeIds) {
        const node = nodeById.get(nodeId);
        if (!node || node.kind === 'register') continue;
        const evaluator = circuit.evaluators[nodeId];
        if (!evaluator) {
          throw new Error(`Missing evaluator for node '${nodeId}'.`);
        }
        const outputs = evaluator({
          snapshot: preTick,
          prevRegisters,
          nextInputs,
          clockEdge,
          tick: t,
        });
        for (const [netId, nextValue] of Object.entries(outputs)) {
          pendingWrites.push({ nodeId, netId, nextValue });
        }
      }

      // Phase 2: atomic commit + GateEvent recording
      const changedThisTick = new Set<string>();
      for (const write of pendingWrites) {
        const prevValue = current[write.netId];
        if (!prevValue || !vectorsEqual(prevValue, write.nextValue)) {
          const frozenNext = cloneVector(write.nextValue);
          events.push({
            tick: t,
            nodeId: write.nodeId,
            netId: write.netId,
            prevValue: prevValue ?? frozenNext,
            nextValue: frozenNext,
          });
          current[write.netId] = frozenNext;
          changedThisTick.add(write.netId);
          lastChangedTick = t;
        }
      }

      // Phase 3: intra-tick zero-delay settle (adds mutated nets to changedThisTick)
      if (changedThisTick.size > 0 && !settleZeroDelay(t, changedThisTick)) {
        settled = false;
        warnings.push('oscillation-cap-hit');
        snapshots[t] = freezeSnapshot(current);
        break;
      }

      // Phase 4: schedule delayed fanout from all nets changed in Phase 2 + Phase 3
      if (changedThisTick.size > 0) {
        scheduleDelayedFanout(t, changedThisTick);
      }

      snapshots[t] = freezeSnapshot(current);
      prevTick = t;
    }
  }

  const finalSnapshots = settled ? snapshots.slice(0, lastChangedTick + 1) : snapshots;
  const maxTick = finalSnapshots.length - 1;
  const settledSnap = finalSnapshots[maxTick]!;

  const finalRegRecord: Record<string, BitVector> = {};
  let hasUninitializedReg = false;
  for (const regId of circuit.registerIds) {
    const vec = settledSnap[regId] ?? prevRegisters[regId];
    if (vec) {
      finalRegRecord[regId] = cloneVector(vec);
      if (hasUnknown(vec)) hasUninitializedReg = true;
    }
  }
  if (hasUninitializedReg) warnings.push('uninitialized-register');

  return {
    circuitId: circuit.id,
    maxTick,
    snapshots: Object.freeze(finalSnapshots),
    events: Object.freeze(events),
    finalRegisters: Object.freeze(finalRegRecord) as RegisterState,
    settled,
    warnings: Object.freeze(warnings),
  };
}
