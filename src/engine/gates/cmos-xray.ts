import { assertBit } from '../core/logic3';
import type {
  Bit,
  CmosEvaluation,
  CmosGateType,
  RailPathState,
  TransistorState,
} from '../core/types';

function pmosState(gate: Bit): TransistorState {
  if (gate === 0) return 'conducting';
  if (gate === 1) return 'cutoff';
  return 'unknown';
}

function nmosState(gate: Bit): TransistorState {
  if (gate === 1) return 'conducting';
  if (gate === 0) return 'cutoff';
  return 'unknown';
}

function singlePath(state: TransistorState): RailPathState {
  if (state === 'conducting') return 'on';
  if (state === 'cutoff') return 'off';
  return 'unknown';
}

function parallelPath(a: TransistorState, b: TransistorState): RailPathState {
  if (a === 'conducting' || b === 'conducting') return 'on';
  if (a === 'cutoff' && b === 'cutoff') return 'off';
  return 'unknown';
}

function seriesPath(a: TransistorState, b: TransistorState): RailPathState {
  if (a === 'cutoff' || b === 'cutoff') return 'off';
  if (a === 'conducting' && b === 'conducting') return 'on';
  return 'unknown';
}

function resolveOutput(pullup: RailPathState, pulldown: RailPathState): Bit {
  if (pullup === 'on' && pulldown === 'off') return 1;
  if (pullup === 'off' && pulldown === 'on') return 0;
  return 'X';
}

function assertBinaryInput(name: string, inputs: readonly Bit[], arity: number): void {
  if (inputs.length !== arity) {
    throw new RangeError(
      `CMOS gate '${name}' expects ${arity} input(s), got ${inputs.length}.`,
    );
  }
  for (let i = 0; i < inputs.length; i += 1) {
    assertBit(`${name}.inputs[${i}]`, inputs[i]);
  }
}

/** Switch-level complementary CMOS evaluator for NOT, NAND2, and NOR2. */
export function evaluateCmosGate(
  gateType: CmosGateType,
  inputs: readonly Bit[],
): CmosEvaluation {
  if (gateType === 'NOT') {
    assertBinaryInput('NOT', inputs, 1);
    const a = inputs[0] as Bit;
    const pA = pmosState(a);
    const nA = nmosState(a);
    const pullupPath = singlePath(pA);
    const pulldownPath = singlePath(nA);
    return {
      gateType,
      inputs: Object.freeze([a]),
      pmos: Object.freeze([{ id: 'pA', inputIndex: 0, state: pA }]),
      nmos: Object.freeze([{ id: 'nA', inputIndex: 0, state: nA }]),
      pullupPath,
      pulldownPath,
      contention: pullupPath === 'on' && pulldownPath === 'on',
      floating: pullupPath === 'off' && pulldownPath === 'off',
      output: resolveOutput(pullupPath, pulldownPath),
    };
  }

  assertBinaryInput(gateType, inputs, 2);
  const a = inputs[0] as Bit;
  const b = inputs[1] as Bit;
  const pA = pmosState(a);
  const pB = pmosState(b);
  const nA = nmosState(a);
  const nB = nmosState(b);

  const pullupPath = gateType === 'NAND2' ? parallelPath(pA, pB) : seriesPath(pA, pB);
  const pulldownPath = gateType === 'NAND2' ? seriesPath(nA, nB) : parallelPath(nA, nB);

  return {
    gateType,
    inputs: Object.freeze([a, b]),
    pmos: Object.freeze([
      { id: 'pA', inputIndex: 0, state: pA },
      { id: 'pB', inputIndex: 1, state: pB },
    ]),
    nmos: Object.freeze([
      { id: 'nA', inputIndex: 0, state: nA },
      { id: 'nB', inputIndex: 1, state: nB },
    ]),
    pullupPath,
    pulldownPath,
    contention: pullupPath === 'on' && pulldownPath === 'on',
    floating: pullupPath === 'off' && pulldownPath === 'off',
    output: resolveOutput(pullupPath, pulldownPath),
  };
}
