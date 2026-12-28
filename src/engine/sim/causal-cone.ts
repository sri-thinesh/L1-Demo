import type {
  CausalConeResult,
  CircuitDataDef,
  CircuitEngineDef,
  NetBitRef,
  NodeDef,
} from '../core/types';

function bitKey(netId: string, bitIndex: number): string {
  return `${netId}:${bitIndex}`;
}

/** Static topological backward BFS returning upstream nets, nodes, and bit refs. */
export function computeCausalCone(
  circuit: CircuitEngineDef | CircuitDataDef,
  targetNetId: string,
  targetBitIndex?: number,
): CausalConeResult {
  const netById = new Map(circuit.nets.map((n) => [n.id, n]));
  const targetNet = netById.get(targetNetId);
  const netIds = new Set<string>();
  const nodeIds = new Set<string>();
  const netBits = new Set<string>();

  if (!targetNet) {
    return { netIds, nodeIds, netBits };
  }

  const producers = new Map<string, NodeDef[]>();
  for (const node of circuit.nodes) {
    for (const outId of node.outputs) {
      let list = producers.get(outId);
      if (!list) {
        list = [];
        producers.set(outId, list);
      }
      list.push(node);
    }
  }

  const bitDeps = 'bitDependencies' in circuit ? circuit.bitDependencies : undefined;
  const seed: NetBitRef[] = [];
  if (targetBitIndex !== undefined) {
    if (
      !Number.isInteger(targetBitIndex) ||
      targetBitIndex < 0 ||
      targetBitIndex >= targetNet.width
    ) {
      throw new RangeError(
        `Bit index ${String(targetBitIndex)} out of bounds for net '${targetNetId}' (width ${targetNet.width}).`,
      );
    }
    seed.push({ netId: targetNetId, bitIndex: targetBitIndex });
  } else if (targetNet.width === 1) {
    seed.push({ netId: targetNetId, bitIndex: 0 });
  } else {
    for (let i = 0; i < targetNet.width; i += 1) {
      seed.push({ netId: targetNetId, bitIndex: i });
    }
  }

  const visited = new Set<string>();
  const queue: NetBitRef[] = [];
  for (const ref of seed) {
    const key = bitKey(ref.netId, ref.bitIndex);
    if (!visited.has(key)) {
      visited.add(key);
      queue.push(ref);
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentKey = bitKey(current.netId, current.bitIndex);
    netIds.add(current.netId);
    netBits.add(currentKey);

    const nodeList = producers.get(current.netId);
    if (!nodeList) continue;
    for (const node of nodeList) {
      nodeIds.add(node.id);
      const resolver = bitDeps?.[node.id];
      let upstream: NetBitRef[];
      if (resolver) {
        upstream = [...resolver(current.netId, current.bitIndex)];
      } else {
        upstream = [];
        const allInputs = [...node.inputs, ...(node.causalInputs ?? [])];
        for (const inNetId of allInputs) {
          const inNet = netById.get(inNetId);
          if (!inNet) continue;
          for (let b = 0; b < inNet.width; b += 1) {
            upstream.push({ netId: inNetId, bitIndex: b });
          }
        }
      }
      for (const ref of upstream) {
        const key = bitKey(ref.netId, ref.bitIndex);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(ref);
        }
      }
    }
  }

  return { netIds, nodeIds, netBits };
}
