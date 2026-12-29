'use client';

import * as React from 'react';
import { toBinaryString, toHexString } from '@/content/registry';
import type {
  Bit,
  BitVector,
  CausalConeResult,
  CircuitDef,
  LayoutPoint,
  NetSnapshot,
  SubCircuitDef,
} from '@/content/registry';

export interface SchematicViewProps {
  readonly circuit: CircuitDef;
  readonly subCircuitId?: string;
  readonly snapshot: NetSnapshot;
  readonly changedNets: ReadonlySet<string>;
  readonly causalCone: CausalConeResult | null;
  readonly diffEnabled: boolean;
  readonly onZoomNode: (targetId: string) => void;
  readonly onHoverNet?: (netId: string | null, clientX: number, clientY: number) => void;
  readonly onPinNet?: (netId: string) => void;
}

function wirePointsAttr(points: readonly LayoutPoint[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function wireColor(vec: BitVector | undefined) {
  if (!vec)
    return {
      stroke: 'var(--sig-0)',
      dash: undefined as string | undefined,
      active: false,
    };
  if (vec.some((b) => b === 'X'))
    return { stroke: 'var(--sig-x)', dash: '4 3', active: false };
  if (vec.some((b) => b === 1))
    return { stroke: 'var(--sig-1)', dash: undefined, active: true };
  return { stroke: 'var(--sig-0)', dash: undefined, active: false };
}

function bitText(vec: BitVector | undefined, index = 0): string {
  const b: Bit | undefined = vec?.[index];
  if (b === undefined) return '?';
  return b === 'X' ? 'X' : String(b);
}

function busLabel(vec: BitVector | undefined): string {
  if (!vec) return '?';
  const hex = toHexString(vec);
  return hex === 'X' ? toBinaryString(vec) : `${toBinaryString(vec)} (${hex})`;
}

function GateBox({
  x,
  y,
  w,
  h,
  label,
  sub,
  gateType,
  onZoomNode,
  testId,
  highlighted = false,
  dimmed = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  gateType?: string;
  onZoomNode?: (target: string) => void;
  testId?: string;
  highlighted?: boolean;
  dimmed?: boolean;
}) {
  const interactive = Boolean(gateType && onZoomNode);
  return (
    <g
      data-testid={testId}
      data-zoom-target={gateType}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Zoom into ${label}${sub ? `, ${sub}` : ''}` : label}
      onClick={interactive ? () => onZoomNode?.(gateType!) : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onZoomNode?.(gateType!);
              }
            }
          : undefined
      }
      style={{
        cursor: interactive ? 'pointer' : 'default',
        opacity: dimmed ? 0.22 : 1,
        transition: 'opacity 150ms ease-out',
      }}
    >
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        fill={highlighted ? 'var(--well)' : 'var(--surface)'}
        stroke={highlighted ? 'var(--accent)' : 'var(--border-strong)'}
        strokeWidth={highlighted ? 2 : 1}
      />
      <circle cx={x + 10} cy={y + 10} r={3} fill="var(--text-muted)" />
      <text
        x={x + w / 2}
        y={y + h / 2 - (sub ? 5 : -4)}
        textAnchor="middle"
        fontSize={13}
        fontWeight={600}
        fill="var(--text-primary)"
      >
        {label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 14}
          textAnchor="middle"
          fontSize={12}
          fontFamily="var(--font-mono)"
          fill="var(--text-muted)"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

function AdderSubView({
  sub,
  snapshot,
  diffEnabled,
  changedNets,
}: {
  sub: SubCircuitDef;
  snapshot: NetSnapshot;
  diffEnabled: boolean;
  changedNets: ReadonlySet<string>;
}) {
  const layout = sub.layout;
  const subEn = bitText(snapshot['SUB_EN']);
  const c0 = bitText(snapshot['C0']);

  return (
    <svg
      viewBox={`0 0 ${layout.viewBox.w} ${layout.viewBox.h}`}
      role="img"
      aria-label="4-bit ripple-carry adder schematic"
      className="h-full w-full select-none"
    >
      <text x={32} y={36} fontSize={14} fontWeight={600} fill="var(--text-primary)">
        4-Bit Ripple-Carry Adder · SUB_EN = {subEn} · C0 = {c0}
      </text>
      <text
        x={32}
        y={56}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fill="var(--text-muted)"
      >
        A_BUS = {busLabel(snapshot['A_BUS'])} · B_BUS = {busLabel(snapshot['B_BUS'])} ·
        ADD_SUM = {busLabel(snapshot['ADD_SUM'])}
      </text>

      {/* Carry chain wires (exact coordinates from sub.layout.wires for PulseOverlay alignment) */}
      {layout.wires.map((wire) => {
        const vec = snapshot[wire.netId];
        const col = wireColor(vec);
        const pts = wirePointsAttr(wire.points);
        const p0 = wire.points[0]!;
        const p1 = wire.points[1]!;
        const mx = (p0.x + p1.x) / 2;
        const my = (p0.y + p1.y) / 2;
        const showDiff = diffEnabled && changedNets.has(wire.netId);
        return (
          <g key={wire.netId}>
            {showDiff && (
              <polyline
                points={pts}
                fill="none"
                stroke="var(--sig-diff)"
                strokeWidth={8}
                opacity={0.35}
                strokeLinecap="round"
              />
            )}
            <polyline
              points={pts}
              fill="none"
              stroke={col.stroke}
              strokeWidth={col.active ? 3 : 2}
              strokeDasharray={col.dash}
              strokeLinecap="round"
            />
            <text
              x={mx}
              y={my - 10}
              textAnchor="middle"
              fontSize={12}
              fontFamily="var(--font-mono)"
              fontWeight={600}
              fill={col.stroke}
              data-testid={`carry-label-${wire.netId}`}
            >
              {wire.netId}={bitText(vec)}
            </text>
          </g>
        );
      })}

      {/* SUB XOR controlled inverter bank */}
      {[0, 1, 2, 3].map((i) => {
        const rect = layout.nodes[`sub-xor-${i}`];
        if (!rect) return null;
        return (
          <g key={`sub-xor-${i}`}>
            <line
              x1={rect.x + rect.w}
              y1={rect.y + rect.h / 2}
              x2={230}
              y2={rect.y + rect.h / 2}
              stroke={wireColor(snapshot['B_EFF']).stroke}
              strokeWidth={1.5}
              opacity={0.6}
            />
            <GateBox
              x={rect.x}
              y={rect.y}
              w={rect.w}
              h={rect.h}
              label={`XOR ${i}`}
              sub={`Beff=${bitText(snapshot['B_EFF'], i)}`}
            />
            <text
              x={rect.x - 10}
              y={rect.y + rect.h / 2 + 4}
              textAnchor="end"
              fontSize={12}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              B[{i}]={bitText(snapshot['B_BUS'], i)}
            </text>
          </g>
        );
      })}

      {/* FA0..FA3 ripple stages */}
      {[0, 1, 2, 3].map((i) => {
        const rect = layout.nodes[`fa-${i}`];
        if (!rect) return null;
        const aBit = bitText(snapshot['A_BUS'], i);
        const bEffBit = bitText(snapshot['B_EFF'], i);
        const cIn = bitText(snapshot[`C${i}`]);
        const sBit = bitText(snapshot[`S${i}`]);
        const cOut = bitText(snapshot[`C${i + 1}`]);
        const sumCol = wireColor(snapshot[`S${i}`]);
        const carryActive = snapshot[`C${i + 1}`]?.[0] === 1;

        return (
          <g key={`fa-${i}`} data-testid={`schematic-fa-${i}`}>
            <GateBox
              x={rect.x}
              y={rect.y}
              w={rect.w}
              h={rect.h}
              label={`FA${i}`}
              sub="2 ticks"
              highlighted={carryActive}
            />
            <text
              x={rect.x + 14}
              y={rect.y + 42}
              fontSize={12}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              A[{i}] = {aBit}
            </text>
            <text
              x={rect.x + 14}
              y={rect.y + 64}
              fontSize={12}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              B′[{i}] = {bEffBit}
            </text>
            <text
              x={rect.x + 14}
              y={rect.y + 172}
              fontSize={12}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              Cin (C{i}) = {cIn}
            </text>
            <text
              x={rect.x + rect.w - 14}
              y={rect.y + rect.h - 24}
              textAnchor="end"
              fontSize={12}
              fontFamily="var(--font-mono)"
              fontWeight={600}
              fill={carryActive ? 'var(--sig-1)' : 'var(--text-muted)'}
            >
              Cout = {cOut}
            </text>

            {/* Sum output drop line */}
            <line
              x1={rect.x + rect.w / 2}
              y1={rect.y + rect.h}
              x2={rect.x + rect.w / 2}
              y2={rect.y + rect.h + 52}
              stroke={sumCol.stroke}
              strokeWidth={sumCol.active ? 2.5 : 1.5}
              strokeDasharray={sumCol.dash}
            />
            <text
              x={rect.x + rect.w / 2}
              y={rect.y + rect.h + 74}
              textAnchor="middle"
              fontSize={13}
              fontFamily="var(--font-mono)"
              fontWeight={600}
              fill={sumCol.stroke}
            >
              S{i} = {sBit}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function LogicSubView({
  sub,
  snapshot,
  onZoomNode,
}: {
  sub: SubCircuitDef;
  snapshot: NetSnapshot;
  onZoomNode: (target: string) => void;
}) {
  const { w, h } = sub.layout.viewBox;
  const rows: readonly {
    title: string;
    gateType: 'NOT' | 'NAND2' | 'NOR2';
    secondGate?: 'NOT';
    outNet: string;
    y: number;
  }[] = [
    { title: 'NOT', gateType: 'NOT', outNet: 'LOGIC_NOT', y: 92 },
    { title: 'AND', gateType: 'NAND2', secondGate: 'NOT', outNet: 'LOGIC_AND', y: 204 },
    { title: 'OR', gateType: 'NOR2', secondGate: 'NOT', outNet: 'LOGIC_OR', y: 316 },
    { title: 'XOR', gateType: 'NAND2', outNet: 'LOGIC_XOR', y: 428 },
  ];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="4-bit logic and shift unit schematic"
      className="h-full w-full select-none"
    >
      <text x={32} y={36} fontSize={14} fontWeight={600} fill="var(--text-primary)">
        4-Bit Logic &amp; Shift Unit · click any NOT / NAND2 / NOR2 gate for CMOS X-Ray
      </text>
      <text
        x={32}
        y={56}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fill="var(--text-muted)"
      >
        A_BUS = {busLabel(snapshot['A_BUS'])} · B_BUS = {busLabel(snapshot['B_BUS'])}
      </text>

      {rows.map((row) => (
        <g key={row.title}>
          <text
            x={32}
            y={row.y + 34}
            fontSize={13}
            fontWeight={600}
            fontFamily="var(--font-mono)"
            fill="var(--text-primary)"
          >
            {row.title}
          </text>
          {[3, 2, 1, 0].map((bitIdx, colIdx) => {
            const bx = 120 + colIdx * 206;
            const outBit = bitText(snapshot[row.outNet], bitIdx);
            return (
              <g key={`${row.title}-${bitIdx}`}>
                <GateBox
                  x={bx}
                  y={row.y}
                  w={row.secondGate ? 92 : 148}
                  h={64}
                  label={`${row.gateType} b${bitIdx}`}
                  sub={row.secondGate ? 'stage 1' : `out=${outBit}`}
                  gateType={row.gateType}
                  testId={
                    bitIdx === 0 && row.title === 'NOT' ? 'xray-link-NOT' : undefined
                  }
                  onZoomNode={onZoomNode}
                />
                {row.secondGate && (
                  <>
                    <line
                      x1={bx + 92}
                      y1={row.y + 32}
                      x2={bx + 108}
                      y2={row.y + 32}
                      stroke="var(--border-strong)"
                      strokeWidth={1.5}
                    />
                    <GateBox
                      x={bx + 108}
                      y={row.y}
                      w={74}
                      h={64}
                      label="NOT"
                      sub={`=${outBit}`}
                      gateType="NOT"
                      onZoomNode={onZoomNode}
                    />
                  </>
                )}
              </g>
            );
          })}
          <text
            x={968}
            y={row.y + 38}
            fontSize={12}
            fontFamily="var(--font-mono)"
            fill="var(--sig-1)"
          >
            {toBinaryString(snapshot[row.outNet] ?? [0, 0, 0, 0])}
          </text>
        </g>
      ))}

      {/* Shifter wire maps */}
      <GateBox
        x={180}
        y={540}
        w={280}
        h={52}
        label="SHL Wire (0t)"
        sub={`[A[2:0], 0] = ${busLabel(snapshot['SHIFT_L'])}`}
      />
      <GateBox
        x={600}
        y={540}
        w={280}
        h={52}
        label="SHR Wire (0t)"
        sub={`[0, A[3:1]] = ${busLabel(snapshot['SHIFT_R'])}`}
      />
    </svg>
  );
}

function MuxSubView({
  sub,
  snapshot,
  onZoomNode,
}: {
  sub: SubCircuitDef;
  snapshot: NetSnapshot;
  onZoomNode: (target: string) => void;
}) {
  const { w, h } = sub.layout.viewBox;
  const opVec = snapshot['OP'];
  const opStr = opVec ? toBinaryString(opVec) : 'XXX';
  const s1 = opVec?.[1];
  const s2 = opVec?.[2];

  const isKnownOp = !opStr.includes('X');
  const stage1Active = isKnownOp ? (s2 === 1 ? 2 : 0) + (s1 === 1 ? 1 : 0) : -1;
  const stage2Active = isKnownOp ? (s2 === 1 ? 1 : 0) : -1;

  const s1Specs = [
    {
      id: 'mux-s1-0',
      label: 'ADD / SUB',
      sub: `${toHexString(snapshot['ADD_SUM'] ?? [0, 0, 0, 0])}`,
    },
    {
      id: 'mux-s1-1',
      label: 'AND / OR',
      sub: `${toHexString(snapshot['LOGIC_AND'] ?? [0, 0, 0, 0])} · ${toHexString(snapshot['LOGIC_OR'] ?? [0, 0, 0, 0])}`,
    },
    {
      id: 'mux-s1-2',
      label: 'XOR / NOT',
      sub: `${toHexString(snapshot['LOGIC_XOR'] ?? [0, 0, 0, 0])} · ${toHexString(snapshot['LOGIC_NOT'] ?? [0, 0, 0, 0])}`,
    },
    {
      id: 'mux-s1-3',
      label: 'SHL / SHR',
      sub: `${toHexString(snapshot['SHIFT_L'] ?? [0, 0, 0, 0])} · ${toHexString(snapshot['SHIFT_R'] ?? [0, 0, 0, 0])}`,
    },
  ];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="8 to 1 output multiplexer schematic"
      className="h-full w-full select-none"
    >
      <text x={32} y={36} fontSize={14} fontWeight={600} fill="var(--text-primary)">
        8:1 Output Multiplexer · OP[2:0] = {opStr}
      </text>

      {/* Select line inverters */}
      {[0, 1, 2].map((i) => (
        <GateBox
          key={`mux-inv-s${i}`}
          x={40}
          y={130 + i * 110}
          w={120}
          h={64}
          label={`INV S${i}`}
          sub={`OP[${i}]=${bitText(opVec, i)}`}
          gateType="NOT"
          onZoomNode={onZoomNode}
        />
      ))}

      {/* Connections */}
      <polyline
        points="400,114 450,114 450,179 500,179"
        fill="none"
        stroke={stage1Active === 0 ? 'var(--sig-1)' : 'var(--border-subtle)'}
        strokeWidth={stage1Active === 0 ? 3 : 1.5}
      />
      <polyline
        points="400,244 450,244 450,179 500,179"
        fill="none"
        stroke={stage1Active === 1 ? 'var(--sig-1)' : 'var(--border-subtle)'}
        strokeWidth={stage1Active === 1 ? 3 : 1.5}
      />
      <polyline
        points="400,374 450,374 450,439 500,439"
        fill="none"
        stroke={stage1Active === 2 ? 'var(--sig-1)' : 'var(--border-subtle)'}
        strokeWidth={stage1Active === 2 ? 3 : 1.5}
      />
      <polyline
        points="400,504 450,504 450,439 500,439"
        fill="none"
        stroke={stage1Active === 3 ? 'var(--sig-1)' : 'var(--border-subtle)'}
        strokeWidth={stage1Active === 3 ? 3 : 1.5}
      />
      <polyline
        points="660,179 710,179 710,309 760,309"
        fill="none"
        stroke={stage2Active === 0 ? 'var(--sig-1)' : 'var(--border-subtle)'}
        strokeWidth={stage2Active === 0 ? 3 : 1.5}
      />
      <polyline
        points="660,439 710,439 710,309 760,309"
        fill="none"
        stroke={stage2Active === 1 ? 'var(--sig-1)' : 'var(--border-subtle)'}
        strokeWidth={stage2Active === 1 ? 3 : 1.5}
      />
      <line
        x1={920}
        y1={309}
        x2={1010}
        y2={309}
        stroke={wireColor(snapshot['ALU_OUT']).stroke}
        strokeWidth={3.5}
      />

      {s1Specs.map((spec, idx) => {
        const rect = sub.layout.nodes[spec.id];
        if (!rect) return null;
        return (
          <GateBox
            key={spec.id}
            x={rect.x}
            y={rect.y}
            w={rect.w}
            h={rect.h}
            label={spec.label}
            sub={spec.sub}
            highlighted={stage1Active === idx}
          />
        );
      })}
      <GateBox
        x={500}
        y={135}
        w={160}
        h={88}
        label="Stage 2A"
        sub={`sel S1=${bitText(opVec, 1)}`}
        highlighted={stage2Active === 0}
      />
      <GateBox
        x={500}
        y={395}
        w={160}
        h={88}
        label="Stage 2B"
        sub={`sel S1=${bitText(opVec, 1)}`}
        highlighted={stage2Active === 1}
      />
      <GateBox
        x={760}
        y={265}
        w={160}
        h={88}
        label="Stage 3"
        sub={`sel S2=${bitText(opVec, 2)}`}
        highlighted={isKnownOp}
      />

      <text
        x={1020}
        y={302}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill="var(--text-primary)"
      >
        ALU_OUT
      </text>
      <text
        x={1020}
        y={324}
        fontSize={13}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill={wireColor(snapshot['ALU_OUT']).stroke}
      >
        {busLabel(snapshot['ALU_OUT'])}
      </text>
      <text
        x={400}
        y={586}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fill="var(--text-muted)"
      >
        Selected bit S0={bitText(opVec, 0)} · Active path highlighted
      </text>
    </svg>
  );
}

function FlagSubView({
  sub,
  snapshot,
  onZoomNode,
}: {
  sub: SubCircuitDef;
  snapshot: NetSnapshot;
  onZoomNode: (target: string) => void;
}) {
  const { w, h } = sub.layout.viewBox;
  const aluOut = snapshot['ALU_OUT'];
  const c3 = bitText(snapshot['C3']);
  const c4 = bitText(snapshot['C4']);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="Status flag unit schematic"
      className="h-full w-full select-none"
    >
      <text x={32} y={36} fontSize={14} fontWeight={600} fill="var(--text-primary)">
        Status Flag Unit · ALU_OUT = {busLabel(aluOut)} · C3={c3} · C4={c4}
      </text>

      {/* Z path wires */}
      <polyline
        points="340,90 380,90 380,112 420,112"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth={1.5}
      />
      <polyline
        points="340,150 380,150 380,128 420,128"
        fill="none"
        stroke="var(--border-strong)"
        strokeWidth={1.5}
      />
      <line
        x1={540}
        y1={120}
        x2={600}
        y2={120}
        stroke="var(--border-strong)"
        strokeWidth={1.5}
      />
      <line
        x1={720}
        y1={120}
        x2={830}
        y2={120}
        stroke={wireColor(snapshot['FLAG_Z_RAW']).stroke}
        strokeWidth={2.5}
      />

      <GateBox
        x={220}
        y={64}
        w={120}
        h={52}
        label="NOR LO"
        sub="r0 | r1"
        gateType="NOR2"
        onZoomNode={onZoomNode}
      />
      <GateBox
        x={220}
        y={124}
        w={120}
        h={52}
        label="NOR HI"
        sub="r2 | r3"
        gateType="NOR2"
        onZoomNode={onZoomNode}
      />
      <GateBox
        x={420}
        y={94}
        w={120}
        h={52}
        label="Z NAND"
        gateType="NAND2"
        onZoomNode={onZoomNode}
      />
      <GateBox
        x={600}
        y={94}
        w={120}
        h={52}
        label="Z INV"
        gateType="NOT"
        onZoomNode={onZoomNode}
      />
      <text
        x={844}
        y={125}
        fontSize={13}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill={wireColor(snapshot['FLAG_Z_RAW']).stroke}
      >
        Z = {bitText(snapshot['FLAG_Z_RAW'])}
      </text>

      {/* C path */}
      <GateBox x={420} y={220} w={180} h={80} label="C Mux" sub="C4 / A[3] / A[0] / 0" />
      <line
        x1={600}
        y1={260}
        x2={830}
        y2={260}
        stroke={wireColor(snapshot['FLAG_C_RAW']).stroke}
        strokeWidth={2.5}
      />
      <text
        x={844}
        y={265}
        fontSize={13}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill={wireColor(snapshot['FLAG_C_RAW']).stroke}
      >
        C = {bitText(snapshot['FLAG_C_RAW'])}
      </text>

      {/* N path */}
      <GateBox x={420} y={350} w={180} h={52} label="Sign Tap" sub="ALU_OUT[3]" />
      <line
        x1={600}
        y1={376}
        x2={830}
        y2={376}
        stroke={wireColor(snapshot['FLAG_N_RAW']).stroke}
        strokeWidth={2.5}
      />
      <text
        x={844}
        y={381}
        fontSize={13}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill={wireColor(snapshot['FLAG_N_RAW']).stroke}
      >
        N = {bitText(snapshot['FLAG_N_RAW'])}
      </text>

      {/* V path */}
      <GateBox
        x={420}
        y={452}
        w={140}
        h={52}
        label="Arith NOR"
        sub="OP[2:1]=00"
        gateType="NOR2"
        onZoomNode={onZoomNode}
      />
      <GateBox x={600} y={452} w={140} h={52} label="V = C3 ^ C4" sub={`${c3} ^ ${c4}`} />
      <line
        x1={560}
        y1={478}
        x2={600}
        y2={478}
        stroke="var(--border-strong)"
        strokeWidth={1.5}
      />
      <line
        x1={740}
        y1={478}
        x2={830}
        y2={478}
        stroke={wireColor(snapshot['FLAG_V_RAW']).stroke}
        strokeWidth={2.5}
      />
      <text
        x={844}
        y={483}
        fontSize={13}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill={wireColor(snapshot['FLAG_V_RAW']).stroke}
      >
        V = {bitText(snapshot['FLAG_V_RAW'])}
      </text>
    </svg>
  );
}

function RegSubView({
  sub,
  snapshot,
  onZoomNode,
}: {
  sub: SubCircuitDef;
  snapshot: NetSnapshot;
  onZoomNode: (target: string) => void;
}) {
  const { w, h } = sub.layout.viewBox;
  const clk = bitText(snapshot['CLK']);
  const rst = bitText(snapshot['RST']);
  const dVec = snapshot['ALU_OUT'];
  const qVec = snapshot['RES_REG'];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="4-bit edge-triggered register schematic"
      className="h-full w-full select-none"
    >
      <text x={32} y={36} fontSize={14} fontWeight={600} fill="var(--text-primary)">
        4-Bit Edge-Triggered Register · CLK={clk} · RST={rst} · RES_REG={busLabel(qVec)}
      </text>

      <GateBox
        x={180}
        y={460}
        w={110}
        h={52}
        label="RST INV"
        sub={`RST=${rst}`}
        gateType="NOT"
        onZoomNode={onZoomNode}
      />
      <line
        x1={290}
        y1={486}
        x2={360}
        y2={486}
        stroke={wireColor(snapshot['RST']).stroke}
        strokeWidth={1.5}
      />
      <line
        x1={360}
        y1={106}
        x2={360}
        y2={486}
        stroke={wireColor(snapshot['RST']).stroke}
        strokeWidth={1.5}
      />

      {[3, 2, 1, 0].map((bitIdx, row) => {
        const y = 64 + row * 116;
        const dBit = bitText(dVec, bitIdx);
        const qBit = bitText(qVec, bitIdx);
        return (
          <g key={`dff-${bitIdx}`}>
            <line
              x1={260}
              y1={y + 30}
              x2={400}
              y2={y + 30}
              stroke="var(--border-strong)"
              strokeWidth={1.5}
            />
            <text
              x={248}
              y={y + 34}
              textAnchor="end"
              fontSize={12}
              fontFamily="var(--font-mono)"
              fill="var(--text-muted)"
            >
              D[{bitIdx}]={dBit}
            </text>
            <GateBox
              x={400}
              y={y}
              w={280}
              h={84}
              label={`DFF${bitIdx}`}
              sub={`Q = ${qBit} (edge-triggered)`}
            />
            <polygon
              points={`400,${y + 52} 412,${y + 60} 400,${y + 68}`}
              fill="var(--text-muted)"
            />
            <line
              x1={680}
              y1={y + 42}
              x2={820}
              y2={y + 42}
              stroke={wireColor(qVec).stroke}
              strokeWidth={2.5}
            />
            <text
              x={834}
              y={y + 46}
              fontSize={13}
              fontFamily="var(--font-mono)"
              fontWeight={600}
              fill={wireColor(qVec).stroke}
            >
              Q[{bitIdx}]={qBit}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Level 2 Schematic view supporting both top-level datapath and all 5 sub-circuits.
 */
export function SchematicView({
  circuit,
  subCircuitId,
  snapshot,
  changedNets,
  causalCone,
  diffEnabled,
  onZoomNode,
  onHoverNet,
  onPinNet,
}: SchematicViewProps) {
  const layout = circuit.layouts.schematic;
  const nodeMap = React.useMemo(
    () => new Map(circuit.nodes.map((n) => [n.id, n])),
    [circuit.nodes],
  );

  if (subCircuitId) {
    const sub = circuit.subCircuits.find((s) => s.id === subCircuitId);
    if (sub?.id === 'adder-4bit') {
      return (
        <AdderSubView
          sub={sub}
          snapshot={snapshot}
          diffEnabled={diffEnabled}
          changedNets={changedNets}
        />
      );
    }
    if (sub?.id === 'logic-unit-4bit') {
      return <LogicSubView sub={sub} snapshot={snapshot} onZoomNode={onZoomNode} />;
    }
    if (sub?.id === 'mux-8to1') {
      return <MuxSubView sub={sub} snapshot={snapshot} onZoomNode={onZoomNode} />;
    }
    if (sub?.id === 'flag-unit') {
      return <FlagSubView sub={sub} snapshot={snapshot} onZoomNode={onZoomNode} />;
    }
    if (sub?.id === 'reg-4bit') {
      return <RegSubView sub={sub} snapshot={snapshot} onZoomNode={onZoomNode} />;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${layout.viewBox.w} ${layout.viewBox.h}`}
      role="img"
      aria-label={`${circuit.name} top-level schematic`}
      className="h-full w-full select-none"
    >
      <text x={32} y={34} fontSize={13} fontWeight={600} fill="var(--text-primary)">
        Top-Level Schematic · click any block to zoom inside
      </text>

      {layout.wires.map((wire, idx) => {
        const vec = snapshot[wire.netId];
        const col = wireColor(vec);
        const pts = wirePointsAttr(wire.points);
        const dimmed = causalCone !== null && !causalCone.netIds.has(wire.netId);
        const showDiff = diffEnabled && changedNets.has(wire.netId);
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
              onHoverNet ? (e) => onHoverNet(wire.netId, e.clientX, e.clientY) : undefined
            }
            onMouseMove={
              onHoverNet ? (e) => onHoverNet(wire.netId, e.clientX, e.clientY) : undefined
            }
            onMouseLeave={onHoverNet ? () => onHoverNet(null, 0, 0) : undefined}
            onClick={onPinNet ? () => onPinNet(wire.netId) : undefined}
          >
            {showDiff && (
              <polyline
                points={pts}
                fill="none"
                stroke="var(--sig-diff)"
                strokeWidth={7}
                opacity={0.35}
                strokeLinecap="round"
              />
            )}
            <polyline
              points={pts}
              fill="none"
              stroke={col.stroke}
              strokeWidth={col.active ? 2.5 : 1.75}
              strokeDasharray={col.dash}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline points={pts} fill="none" stroke="transparent" strokeWidth={12} />
          </g>
        );
      })}

      {Object.entries(layout.nodes).map(([nodeId, rect]) => {
        const node = nodeMap.get(nodeId);
        const sub = circuit.subCircuits.find((s) => s.id === nodeId);
        const zoomTarget = node?.subCircuitId ?? sub?.id;
        const label = node?.label ?? sub?.name ?? nodeId;
        const dimmed =
          causalCone !== null && node !== undefined && !causalCone.nodeIds.has(node.id);

        let subLabel = '';
        if (nodeId === 'reg-a') subLabel = busLabel(snapshot['A_REG']);
        else if (nodeId === 'reg-b') subLabel = busLabel(snapshot['B_REG']);
        else if (nodeId === 'reg-res') subLabel = busLabel(snapshot['RES_REG']);
        else if (nodeId === 'reg-flag') subLabel = busLabel(snapshot['FLAG_REG']);
        else if (nodeId === 'adder-4bit') subLabel = busLabel(snapshot['ADD_SUM']);
        else if (nodeId === 'mux-8to1')
          subLabel = `OUT=${toHexString(snapshot['ALU_OUT'] ?? [0, 0, 0, 0])}`;
        else if (nodeId === 'flag-unit') subLabel = 'Z C N V';
        else if (nodeId === 'logic-unit-4bit') subLabel = 'AND OR XOR NOT';
        else if (nodeId === 'shifter-4bit') subLabel = 'SHL / SHR';
        else if (nodeId === 'bypass-mux-a' || nodeId === 'bypass-mux-b') subLabel = 'MUX';

        // Unique testid rules matching ARCHITECTURE.md Section 10
        let testId: string | undefined;
        if (zoomTarget === 'reg-4bit') {
          testId = nodeId === 'reg-res' ? 'zoom-node-reg-4bit' : undefined;
        } else if (zoomTarget === 'logic-unit-4bit') {
          testId = nodeId === 'logic-unit-4bit' ? 'zoom-node-logic-unit-4bit' : undefined;
        } else if (zoomTarget) {
          testId = `zoom-node-${zoomTarget}`;
        }

        return (
          <GateBox
            key={nodeId}
            x={rect.x}
            y={rect.y}
            w={rect.w}
            h={rect.h}
            label={label}
            sub={subLabel}
            gateType={zoomTarget}
            testId={testId}
            onZoomNode={zoomTarget ? onZoomNode : undefined}
            dimmed={dimmed}
          />
        );
      })}

      {/* Input / Output boundary labels */}
      <text
        x={52}
        y={114}
        textAnchor="end"
        fontSize={12}
        fontFamily="var(--font-mono)"
        fill="var(--text-muted)"
      >
        A
      </text>
      <text
        x={52}
        y={234}
        textAnchor="end"
        fontSize={12}
        fontFamily="var(--font-mono)"
        fill="var(--text-muted)"
      >
        B
      </text>
      <text
        x={1148}
        y={172}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill="var(--text-primary)"
      >
        RES
      </text>
      <text
        x={1148}
        y={469}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill="var(--text-primary)"
      >
        ZCNV
      </text>
    </svg>
  );
}
