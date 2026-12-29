'use client';

import * as React from 'react';
import { toBinaryString, toHexString } from '@/content/registry';
import type {
  BitVector,
  CausalConeResult,
  CircuitDef,
  LayoutPoint,
  NetSnapshot,
} from '@/content/registry';

export interface SystemViewProps {
  readonly circuit: CircuitDef;
  readonly snapshot: NetSnapshot;
  readonly changedNets: ReadonlySet<string>;
  readonly causalCone: CausalConeResult | null;
  readonly diffEnabled: boolean;
  readonly onZoomNode: (subCircuitId: string) => void;
  readonly onHoverNet?: (netId: string | null, clientX: number, clientY: number) => void;
  readonly onPinNet?: (netId: string) => void;
}

const NODE_SUBTITLES: Readonly<Record<string, string>> = {
  'adder-4bit': 'Ripple · 8t',
  'logic-unit-4bit': 'AND OR XOR NOT · 2t',
  'mux-8to1': 'OP[2:0] · 2t',
  'flag-unit': 'Z C N V · 2t',
};

function wirePointsAttr(points: readonly LayoutPoint[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function getWireVisualStyle(vec: BitVector | undefined, width: number) {
  if (!vec) {
    return {
      stroke: 'var(--sig-0)',
      strokeWidth: width > 1 ? 3 : 1.5,
      dash: undefined as string | undefined,
    };
  }
  const hasX = vec.some((b) => b === 'X');
  const has1 = vec.some((b) => b === 1);
  if (hasX) {
    return {
      stroke: 'var(--sig-x)',
      strokeWidth: width > 1 ? 3 : 2,
      dash: '4 3',
    };
  }
  if (has1) {
    return {
      stroke: 'var(--sig-1)',
      strokeWidth: width > 1 ? 3.5 : 2.5,
      dash: undefined,
    };
  }
  return {
    stroke: 'var(--sig-0)',
    strokeWidth: width > 1 ? 3.5 : 1.5,
    dash: undefined,
  };
}

function getBusSlashPos(points: readonly LayoutPoint[]): { x: number; y: number } | null {
  const p0 = points[0];
  const p1 = points[1];
  if (!p0 || !p1) return null;
  const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  if (dist < 28) return null;
  return { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
}

/**
 * Level 1 System view: matte monochrome IC packages with pin-1 corner dots
 * and orthogonal Okabe-Ito color-coded wires. Zero breadboard visuals.
 */
export function SystemView({
  circuit,
  snapshot,
  changedNets,
  causalCone,
  diffEnabled,
  onZoomNode,
  onHoverNet,
  onPinNet,
}: SystemViewProps) {
  const layout = circuit.layouts.system;
  const netMap = React.useMemo(
    () => new Map(circuit.nets.map((n) => [n.id, n])),
    [circuit.nets],
  );
  const nodeMap = React.useMemo(
    () => new Map(circuit.nodes.map((n) => [n.id, n])),
    [circuit.nodes],
  );

  // Order alu-core group backdrop first so inner blocks paint cleanly above it.
  const nodeEntries = React.useMemo(() => {
    return Object.entries(layout.nodes).sort(([a], [b]) => {
      if (a === 'alu-core') return -1;
      if (b === 'alu-core') return 1;
      return 0;
    });
  }, [layout.nodes]);

  return (
    <svg
      viewBox={`0 0 ${layout.viewBox.w} ${layout.viewBox.h}`}
      role="img"
      aria-label={`${circuit.name} system signal-flow diagram`}
      className="h-full w-full select-none"
    >
      {/* Signal wires */}
      <g>
        {layout.wires.map((wire, idx) => {
          const net = netMap.get(wire.netId);
          const width = net?.width ?? 1;
          const vec = snapshot[wire.netId];
          const vis = getWireVisualStyle(vec, width);
          const dimmed = causalCone !== null && !causalCone.netIds.has(wire.netId);
          const showDiff = diffEnabled && changedNets.has(wire.netId);
          const slash = width > 1 ? getBusSlashPos(wire.points) : null;
          const pts = wirePointsAttr(wire.points);

          return (
            <g
              key={`${wire.netId}-${idx}`}
              data-wire-net={wire.netId}
              data-dimmed={dimmed ? 'true' : 'false'}
              data-diff={showDiff ? 'true' : 'false'}
              style={{
                opacity: dimmed ? 0.22 : 1,
                transition: 'opacity 150ms ease-out',
                cursor: onPinNet ? 'pointer' : undefined,
              }}
              onMouseEnter={
                onHoverNet
                  ? (e) => onHoverNet(wire.netId, e.clientX, e.clientY)
                  : undefined
              }
              onMouseMove={
                onHoverNet
                  ? (e) => onHoverNet(wire.netId, e.clientX, e.clientY)
                  : undefined
              }
              onMouseLeave={onHoverNet ? () => onHoverNet(null, 0, 0) : undefined}
              onClick={onPinNet ? () => onPinNet(wire.netId) : undefined}
            >
              {showDiff && (
                <polyline
                  points={pts}
                  fill="none"
                  stroke="var(--sig-diff)"
                  strokeWidth={vis.strokeWidth + 5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.35}
                />
              )}
              <polyline
                points={pts}
                fill="none"
                stroke={vis.stroke}
                strokeWidth={vis.strokeWidth}
                strokeDasharray={vis.dash}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline points={pts} fill="none" stroke="transparent" strokeWidth={12} />
              {slash && (
                <g transform={`translate(${slash.x}, ${slash.y})`}>
                  <line
                    x1={-4}
                    y1={5}
                    x2={4}
                    y2={-5}
                    stroke={vis.stroke}
                    strokeWidth={1.5}
                  />
                  <text
                    x={0}
                    y={-8}
                    textAnchor="middle"
                    fontSize={12}
                    fontFamily="var(--font-mono)"
                    fill="var(--text-muted)"
                  >
                    {width}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </g>

      {/* Monochrome matte IC blocks */}
      <g>
        {nodeEntries.map(([nodeId, rect]) => {
          if (nodeId === 'alu-core') {
            return (
              <g key={nodeId}>
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={rect.w}
                  height={rect.h}
                  rx={12}
                  fill="var(--well)"
                  stroke="var(--border-subtle)"
                  strokeWidth={1}
                />
                <text
                  x={rect.x + 14}
                  y={rect.y + 24}
                  fontSize={12}
                  fontFamily="var(--font-mono)"
                  fontWeight={600}
                  fill="var(--text-muted)"
                >
                  ALU CORE
                </text>
              </g>
            );
          }

          const node = nodeMap.get(nodeId);
          const sub = circuit.subCircuits.find((s) => s.id === nodeId);
          const zoomTarget = node?.subCircuitId ?? sub?.id;
          const title = node?.label ?? sub?.name ?? nodeId;

          let subtitle = NODE_SUBTITLES[nodeId] ?? '';
          if (node?.kind === 'register') {
            const outNetId = node.outputs[0];
            const outVec = outNetId ? snapshot[outNetId] : undefined;
            if (outVec) {
              const hex = toHexString(outVec);
              subtitle = hex === 'X' ? 'XXXX' : `${toBinaryString(outVec)} (${hex})`;
            }
          }

          const isReg4Bit = zoomTarget === 'reg-4bit';
          const isCanonicalRegNode = nodeId === 'reg-res';
          const testId = isReg4Bit
            ? isCanonicalRegNode
              ? 'zoom-node-reg-4bit'
              : undefined
            : zoomTarget
              ? `zoom-node-${zoomTarget}`
              : undefined;

          const dimmed =
            causalCone !== null && node !== undefined && !causalCone.nodeIds.has(node.id);

          return (
            <g
              key={nodeId}
              data-testid={testId}
              data-zoom-target={zoomTarget}
              role={zoomTarget ? 'button' : undefined}
              tabIndex={zoomTarget ? 0 : undefined}
              aria-label={
                zoomTarget
                  ? `Zoom into ${title}${subtitle ? `, ${subtitle}` : ''}`
                  : title
              }
              onClick={zoomTarget ? () => onZoomNode(zoomTarget) : undefined}
              onKeyDown={
                zoomTarget
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onZoomNode(zoomTarget);
                      }
                    }
                  : undefined
              }
              style={{
                opacity: dimmed ? 0.22 : 1,
                cursor: zoomTarget ? 'pointer' : 'default',
                transition: 'opacity 150ms ease-out',
              }}
            >
              <rect
                x={rect.x}
                y={rect.y}
                width={rect.w}
                height={rect.h}
                rx={8}
                fill="var(--surface)"
                stroke="var(--border-strong)"
                strokeWidth={1}
              />
              <circle cx={rect.x + 10} cy={rect.y + 10} r={3} fill="var(--text-muted)" />
              <text
                x={rect.x + rect.w / 2}
                y={rect.y + rect.h / 2 - (subtitle ? 4 : -4)}
                textAnchor="middle"
                fontSize={13}
                fontWeight={600}
                fill="var(--text-primary)"
              >
                {title}
              </text>
              {subtitle && (
                <text
                  x={rect.x + rect.w / 2}
                  y={rect.y + rect.h / 2 + 15}
                  textAnchor="middle"
                  fontSize={12}
                  fontFamily="var(--font-mono)"
                  fill="var(--text-muted)"
                >
                  {subtitle}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
