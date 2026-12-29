'use client';

import * as React from 'react';
import type {
  Bit,
  CmosEvaluation,
  CmosGateType,
  TransistorState,
} from '@/content/registry';
import { cn } from '@/components/ui/cn';

export interface CmosXrayViewProps {
  readonly gateType: CmosGateType;
  readonly inputs: readonly Bit[];
  readonly evaluation: CmosEvaluation;
  readonly onSelectGate: (gate: CmosGateType) => void;
  readonly onCycleInput: (index: number) => void;
}

const GATES: readonly CmosGateType[] = ['NOT', 'NAND2', 'NOR2'];

function transistorColor(state: TransistorState, isPmos: boolean): string {
  if (state === 'conducting') return isPmos ? 'var(--sig-1)' : 'var(--sig-pulse)';
  if (state === 'unknown') return 'var(--sig-x)';
  return 'var(--sig-0)';
}

function transistorBadge(state: TransistorState): string {
  if (state === 'conducting') return 'ON';
  if (state === 'unknown') return 'UNK';
  return 'OFF';
}

function MosSymbol({
  cx,
  cy,
  id,
  kind,
  inputLabel,
  inputVal,
  state,
  gateSide = 'left',
}: {
  cx: number;
  cy: number;
  id: string;
  kind: 'pMOS' | 'nMOS';
  inputLabel: string;
  inputVal: Bit;
  state: TransistorState;
  gateSide?: 'left' | 'right';
}) {
  const isPmos = kind === 'pMOS';
  const stroke = transistorColor(state, isPmos);
  const dash = state === 'unknown' ? '4 3' : state === 'cutoff' ? '2 4' : undefined;
  const dir = gateSide === 'left' ? -1 : 1;
  const gatePlateX = cx + dir * 16;
  const gatePinX = cx + dir * 48;
  const bubbleX = cx + dir * 21;
  const labelX = cx + dir * -18;
  const textAnchor = gateSide === 'left' ? 'start' : 'end';

  return (
    <g
      data-testid={`cmos-transistor-${id}`}
      data-transistor-state={state}
      aria-label={`${id} ${kind} gate ${inputLabel}=${inputVal}, ${state}`}
    >
      {/* Subtle state halo when conducting */}
      {state === 'conducting' && (
        <rect
          x={cx - 10}
          y={cy - 22}
          width={20}
          height={44}
          rx={6}
          fill={stroke}
          opacity={0.12}
        />
      )}

      {/* Channel (source -> drain) */}
      <line
        x1={cx}
        y1={cy - 24}
        x2={cx}
        y2={cy + 24}
        stroke={stroke}
        strokeWidth={state === 'conducting' ? 3.5 : 2}
        strokeDasharray={dash}
        strokeLinecap="round"
      />

      {/* Gate plate */}
      <line
        x1={gatePlateX}
        y1={cy - 18}
        x2={gatePlateX}
        y2={cy + 18}
        stroke="var(--text-primary)"
        strokeWidth={2}
      />

      {/* pMOS inversion bubble */}
      {isPmos && (
        <circle
          cx={bubbleX}
          cy={cy}
          r={4.5}
          fill="var(--surface)"
          stroke="var(--text-primary)"
          strokeWidth={1.75}
        />
      )}

      {/* Gate lead */}
      <line
        x1={isPmos ? bubbleX + dir * 4.5 : gatePlateX}
        y1={cy}
        x2={gatePinX}
        y2={cy}
        stroke={
          inputVal === 1
            ? 'var(--sig-1)'
            : inputVal === 'X'
              ? 'var(--sig-x)'
              : 'var(--sig-0)'
        }
        strokeWidth={inputVal === 1 ? 2.5 : 1.75}
        strokeDasharray={inputVal === 'X' ? '4 3' : undefined}
      />

      {/* Gate input label */}
      <text
        x={gatePinX + dir * 6}
        y={cy + 4}
        textAnchor={gateSide === 'left' ? 'end' : 'start'}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill="var(--text-primary)"
      >
        {inputLabel}={inputVal}
      </text>

      {/* Transistor name & state */}
      <text
        x={labelX}
        y={cy - 4}
        textAnchor={textAnchor}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fontWeight={600}
        fill="var(--text-primary)"
      >
        {id}
      </text>
      <text
        x={labelX}
        y={cy + 12}
        textAnchor={textAnchor}
        fontSize={12}
        fontFamily="var(--font-mono)"
        fill={stroke}
      >
        {transistorBadge(state)}
      </text>
    </g>
  );
}

function railStroke(pathState: 'on' | 'off' | 'unknown', isPullup: boolean) {
  if (pathState === 'on') return isPullup ? 'var(--sig-1)' : 'var(--sig-pulse)';
  if (pathState === 'unknown') return 'var(--sig-x)';
  return 'var(--sig-0)';
}

/**
 * Level 3 switch-level CMOS Transistor X-Ray view (NOT, NAND2, NOR2).
 * Driven purely by evaluateCmosGate(...) from src/engine/gates/cmos-xray.ts.
 */
export function CmosXrayView({
  gateType,
  inputs,
  evaluation,
  onSelectGate,
  onCycleInput,
}: CmosXrayViewProps) {
  const pullupColor = railStroke(evaluation.pullupPath, true);
  const pulldownColor = railStroke(evaluation.pulldownPath, false);
  const outColor =
    evaluation.output === 1
      ? 'var(--sig-1)'
      : evaluation.output === 'X'
        ? 'var(--sig-x)'
        : 'var(--sig-0)';

  const pA = evaluation.pmos[0]!;
  const pB = evaluation.pmos[1];
  const nA = evaluation.nmos[0]!;
  const nB = evaluation.nmos[1];
  const aVal = inputs[0] ?? 0;
  const bVal = inputs[1] ?? 0;

  return (
    <div className="flex w-full max-w-[820px] flex-col items-center gap-4">
      {/* Inline gate selector + independent 3-state input controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div
          role="tablist"
          aria-label="CMOS gate selector"
          className="inline-flex items-center gap-0.5 rounded-[8px] border border-border-subtle bg-well p-0.5"
        >
          {GATES.map((gate) => {
            const active = gate === gateType;
            return (
              <button
                key={gate}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`xray-gate-${gate}`}
                onClick={() => onSelectGate(gate)}
                className={cn(
                  'min-h-[44px] min-w-[68px] rounded-[6px] px-3 font-mono text-xs font-medium transition-colors duration-150 ease-out cursor-pointer',
                  active
                    ? 'border border-border-subtle bg-surface text-text-primary'
                    : 'border border-transparent bg-transparent text-text-muted hover:text-text-primary',
                )}
              >
                {gate}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {inputs.map((bit, idx) => {
            const label = idx === 0 ? 'A' : 'B';
            return (
              <button
                key={idx}
                type="button"
                data-testid={`xray-input-${idx}`}
                aria-label={`X-Ray input ${label} (${bit}) — click to cycle 0, 1, X`}
                onClick={() => onCycleInput(idx)}
                className={cn(
                  'min-h-[44px] min-w-[76px] rounded-[8px] border px-3 font-mono text-xs font-semibold l1-tabular transition-colors duration-150 ease-out cursor-pointer',
                  bit === 1
                    ? 'border-sig-1 bg-sig-1 text-surface'
                    : bit === 'X'
                      ? 'border-dashed border-sig-x bg-surface text-sig-x'
                      : 'border-border-strong bg-surface text-text-primary hover:bg-well',
                )}
              >
                {label} = {bit}
              </button>
            );
          })}
        </div>
      </div>

      {/* Switch-level transistor stack diagram */}
      <div className="w-full overflow-hidden rounded-[12px] border border-border-subtle bg-surface p-2">
        <svg
          viewBox="0 0 760 440"
          role="img"
          aria-label={`CMOS ${gateType} transistor stack, output ${evaluation.output}, pull-up ${evaluation.pullupPath}, pull-down ${evaluation.pulldownPath}`}
          className="h-auto w-full select-none"
        >
          {/* VDD top rail */}
          <line
            x1={180}
            y1={46}
            x2={540}
            y2={46}
            stroke={pullupColor}
            strokeWidth={evaluation.pullupPath === 'on' ? 4 : 2.5}
          />
          <text
            x={360}
            y={30}
            textAnchor="middle"
            fontSize={13}
            fontFamily="var(--font-mono)"
            fontWeight={600}
            fill={pullupColor}
          >
            VDD (1) · Pull-Up {evaluation.pullupPath.toUpperCase()}
          </text>

          {/* GND bottom rail */}
          <line
            x1={180}
            y1={394}
            x2={540}
            y2={394}
            stroke={pulldownColor}
            strokeWidth={evaluation.pulldownPath === 'on' ? 4 : 2.5}
          />
          {/* Ground prongs */}
          <line
            x1={346}
            y1={404}
            x2={374}
            y2={404}
            stroke={pulldownColor}
            strokeWidth={2}
          />
          <line
            x1={352}
            y1={411}
            x2={368}
            y2={411}
            stroke={pulldownColor}
            strokeWidth={2}
          />
          <line
            x1={357}
            y1={418}
            x2={363}
            y2={418}
            stroke={pulldownColor}
            strokeWidth={2}
          />
          <line
            x1={360}
            y1={394}
            x2={360}
            y2={404}
            stroke={pulldownColor}
            strokeWidth={2}
          />
          <text
            x={360}
            y={434}
            textAnchor="middle"
            fontSize={12}
            fontFamily="var(--font-mono)"
            fontWeight={600}
            fill={pulldownColor}
          >
            GND (0) · Pull-Down {evaluation.pulldownPath.toUpperCase()}
          </text>

          {/* Output junction Y */}
          <line
            x1={360}
            y1={220}
            x2={590}
            y2={220}
            stroke={outColor}
            strokeWidth={evaluation.output === 1 ? 3.5 : 2.5}
            strokeDasharray={evaluation.output === 'X' ? '4 3' : undefined}
          />
          <circle
            cx={360}
            cy={220}
            r={5}
            fill={outColor}
            stroke="var(--surface)"
            strokeWidth={1.5}
          />
          <rect
            x={590}
            y={196}
            width={118}
            height={48}
            rx={10}
            fill="var(--well)"
            stroke={outColor}
            strokeWidth={2}
            strokeDasharray={evaluation.output === 'X' ? '4 3' : undefined}
          />
          <text
            x={649}
            y={226}
            textAnchor="middle"
            data-testid="xray-output"
            fontSize={15}
            fontFamily="var(--font-mono)"
            fontWeight={700}
            fill={outColor}
          >
            Y = {evaluation.output}
          </text>

          {/* Gate-specific complementary transistor stacks */}
          {gateType === 'NOT' && (
            <>
              <line
                x1={360}
                y1={46}
                x2={360}
                y2={106}
                stroke={pullupColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={154}
                x2={360}
                y2={220}
                stroke={pullupColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={220}
                x2={360}
                y2={286}
                stroke={pulldownColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={334}
                x2={360}
                y2={394}
                stroke={pulldownColor}
                strokeWidth={2.5}
              />

              <MosSymbol
                cx={360}
                cy={130}
                id="pA"
                kind="pMOS"
                inputLabel="A"
                inputVal={aVal}
                state={pA.state}
              />
              <MosSymbol
                cx={360}
                cy={310}
                id="nA"
                kind="nMOS"
                inputLabel="A"
                inputVal={aVal}
                state={nA.state}
              />
            </>
          )}

          {gateType === 'NAND2' && pB && nB && (
            <>
              {/* Parallel pMOS pull-up (pA || pB) */}
              <polyline
                points="260,46 260,106"
                fill="none"
                stroke={pA.state === 'conducting' ? 'var(--sig-1)' : 'var(--sig-0)'}
                strokeWidth={2.5}
              />
              <polyline
                points="460,46 460,106"
                fill="none"
                stroke={pB.state === 'conducting' ? 'var(--sig-1)' : 'var(--sig-0)'}
                strokeWidth={2.5}
              />
              <polyline
                points="260,154 260,192 460,192 460,154"
                fill="none"
                stroke={pullupColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={192}
                x2={360}
                y2={220}
                stroke={pullupColor}
                strokeWidth={2.5}
              />

              {/* Series nMOS pull-down (nA -- nB) */}
              <line
                x1={360}
                y1={220}
                x2={360}
                y2={250}
                stroke={pulldownColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={298}
                x2={360}
                y2={318}
                stroke={pulldownColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={366}
                x2={360}
                y2={394}
                stroke={pulldownColor}
                strokeWidth={2.5}
              />

              <MosSymbol
                cx={260}
                cy={130}
                id="pA"
                kind="pMOS"
                inputLabel="A"
                inputVal={aVal}
                state={pA.state}
                gateSide="left"
              />
              <MosSymbol
                cx={460}
                cy={130}
                id="pB"
                kind="pMOS"
                inputLabel="B"
                inputVal={bVal}
                state={pB.state}
                gateSide="right"
              />
              <MosSymbol
                cx={360}
                cy={274}
                id="nA"
                kind="nMOS"
                inputLabel="A"
                inputVal={aVal}
                state={nA.state}
                gateSide="left"
              />
              <MosSymbol
                cx={360}
                cy={342}
                id="nB"
                kind="nMOS"
                inputLabel="B"
                inputVal={bVal}
                state={nB.state}
                gateSide="right"
              />
            </>
          )}

          {gateType === 'NOR2' && pB && nB && (
            <>
              {/* Series pMOS pull-up (pA -- pB) */}
              <line
                x1={360}
                y1={46}
                x2={360}
                y2={74}
                stroke={pullupColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={122}
                x2={360}
                y2={142}
                stroke={pullupColor}
                strokeWidth={2.5}
              />
              <line
                x1={360}
                y1={190}
                x2={360}
                y2={220}
                stroke={pullupColor}
                strokeWidth={2.5}
              />

              {/* Parallel nMOS pull-down (nA || nB) */}
              <line
                x1={360}
                y1={220}
                x2={360}
                y2={248}
                stroke={pulldownColor}
                strokeWidth={2.5}
              />
              <polyline
                points="260,286 260,248 460,248 460,286"
                fill="none"
                stroke={pulldownColor}
                strokeWidth={2.5}
              />
              <line
                x1={260}
                y1={334}
                x2={260}
                y2={394}
                stroke={nA.state === 'conducting' ? 'var(--sig-pulse)' : 'var(--sig-0)'}
                strokeWidth={2.5}
              />
              <line
                x1={460}
                y1={334}
                x2={460}
                y2={394}
                stroke={nB.state === 'conducting' ? 'var(--sig-pulse)' : 'var(--sig-0)'}
                strokeWidth={2.5}
              />

              <MosSymbol
                cx={360}
                cy={98}
                id="pA"
                kind="pMOS"
                inputLabel="A"
                inputVal={aVal}
                state={pA.state}
                gateSide="left"
              />
              <MosSymbol
                cx={360}
                cy={166}
                id="pB"
                kind="pMOS"
                inputLabel="B"
                inputVal={bVal}
                state={pB.state}
                gateSide="right"
              />
              <MosSymbol
                cx={260}
                cy={310}
                id="nA"
                kind="nMOS"
                inputLabel="A"
                inputVal={aVal}
                state={nA.state}
                gateSide="left"
              />
              <MosSymbol
                cx={460}
                cy={310}
                id="nB"
                kind="nMOS"
                inputLabel="B"
                inputVal={bVal}
                state={nB.state}
                gateSide="right"
              />
            </>
          )}
        </svg>
      </div>

      {/* Quiet rail-path status readout */}
      <div className="flex flex-wrap items-center justify-center gap-4 font-mono text-xs text-text-muted l1-tabular">
        <span>
          Pull-up: <strong className="text-text-primary">{evaluation.pullupPath}</strong>
        </span>
        <span>
          Pull-down:{' '}
          <strong className="text-text-primary">{evaluation.pulldownPath}</strong>
        </span>
        <span>
          Contention:{' '}
          <strong className="text-text-primary">
            {evaluation.contention ? 'yes' : 'no'}
          </strong>
        </span>
        <span>
          Floating:{' '}
          <strong className="text-text-primary">
            {evaluation.floating ? 'yes' : 'no'}
          </strong>
        </span>
      </div>
    </div>
  );
}
