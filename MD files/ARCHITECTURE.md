# L1: Architecture

## 1. Non-Negotiable Principles
1. **Engine is pure.** All 3-state logic, propagation scheduling, CMOS evaluation, causal-cone BFS, and snapshot diff live in `src/engine`. Zero React, Next.js, Zod, or DOM/window imports.
2. **UI is thin.** Components render snapshots from `src/engine` and dispatch actions to Zustand. Components never compute gate outputs, carry bits, flags, or CMOS conduction states.
3. **Single source of truth.** `src/engine/circuits/alu-4bit-datapath.ts` defines topology, nets, nodes, slots, sub-circuits, and layouts once. `src/content/schema.ts` validates it with Zod via `scripts/validate-content.ts`.
4. **One-way data flow.** URL → `localStorage` → defaults → Zustand store → `advanceStimulus(...)` → `SimulationRun` → SVG views + Canvas `PulseOverlay` + Canvas `TimingStrip` + I/O devices.
5. **Derived data is never stored.** Store holds inputs, registers, slot bindings, UI view/zoom/drawer flags, playback cursor, pinned IDs, and timing channels. Signals, flags, causal cones, and diff maps are memoized derivations.

## 2. Repository Layout
All 12 planning documents live exclusively inside `MD files/` (no duplicate root `AGENTS.md` or `README.md`).

```text
l1/
  MD files/                    12 planning docs (sole documentation root)
  postcss.config.mjs           Tailwind v4 PostCSS plugin (@tailwindcss/postcss)
  reports/                     Testing agent reports (layer-<n>-report.md)
  scripts/                     validate-content.ts
  e2e/                         Playwright specs
  src/
    app/
      layout.tsx               Root layout, fonts, theme provider, single katex.min.css import
      globals.css              Tailwind v4 @import + @theme inline dual-mood tokens
      not-found.tsx            Calm 404 page with Home link
      page.tsx                 Minimal Home page
      circuits/[id]/page.tsx   Statically generated Circuit Workspace route
    mdx-components.tsx         Required Next.js App Router MDX mapping
    engine/                    PURE TypeScript (zero react/next/dom/zod)
      core/                    types.ts  logic3.ts  format-bits.ts
      gates/                   primitives.ts  cmos-xray.ts
      blocks/                  full-adder.ts  alu-4bit.ts  mux.ts  register.ts  flags.ts
      sim/                     scheduler.ts  runner.ts  causal-cone.ts  diff.ts
      circuits/                alu-4bit-datapath.ts  index.ts
    content/
      schema.ts                Zod schemas (CircuitDef, DeviceDef, WalkthroughDef)
      devices.ts               7 input + 9 output DeviceDefs + compatibility helpers
      walkthroughs/            wt-01.ts..wt-06.ts + wt-01.mdx..wt-06.mdx
      registry.ts              Typed ID lookups for circuits, devices, walkthroughs
    store/                     workspace-store.ts (Zustand)
    lib/                       url-state.ts  storage.ts  format.ts
    components/
      ui/                      Minimal shadcn primitives
      layout/                  AppShell, TopBar (left/center/right slots), ThemeToggle, PresentToggle
      workspace/               WorkspaceShell, BreadcrumbBar, PlaybackBar, ShareButton, UrlNotice
      canvas/                  CircuitStage, SystemView, SchematicView, CmosXrayView,
                               PulseOverlay (Canvas 2D), TimingStrip (Canvas 2D)
      devices/                 InputSlot, OutputSlot, SlotSwapPopover, device renderers
      inspector/               ProbeTooltip, PinnedProbesDrawer, WalkthroughCard
  *.test.ts                    Vitest unit tests colocated next to source files
```

### Module Split: `engine/core/format-bits.ts` vs `lib/format.ts`
- `src/engine/core/format-bits.ts`: pure `BitVector` math/conversion (`toBinaryString`, `toHexString`, `toUnsignedInt`, `toSignedInt`, `toThreeStateString`, `fromMsbString`).
- `src/lib/format.ts`: UI copy formatting (`formatFrequency`, `formatTickLabel`, `formatBitLabel`, `formatFlagReason`, `formatWarning`).

## 3. ESLint Import-Boundary Matrix
Implemented via custom zero-dep path-resolving ESLint rule `l1/enforce-boundaries` in `eslint.config.mjs` (allow-lists block relative `./../`, deep `../../../../`, bare `src/`, and `node:*` escapes). `tsconfig.json` includes `dom` globally for UI files, so `eslint.config.mjs` is the authoritative enforcer of zero DOM/global usage in `src/engine/**`.
| Source path | Allowed imports | Forbidden imports |
|---|---|---|
| `src/engine/**` | `src/engine/**` (and `vitest` in `*.test.ts`) | `react`, `next`, `zod`, `src/content/**`, `src/store/**`, `src/lib/**`, `src/components/**`, `src/app/**`, DOM globals |
| `src/content/**` | `src/content/**`, `zod`, types & circuit data from `src/engine/**` | `react`, `next`, `src/store/**`, `src/components/**`, `src/app/**` |
| `src/store/**` | `zustand`, `src/content/registry`, `src/lib/**`, `src/engine/**` | `react`, `next`, `src/components/**`, `src/app/**` |
| `src/lib/**` | `zod`, `src/content/**`, `src/engine/**` | `react`, `next`, `src/store/**`, `src/components/**`, `src/app/**` |
| `src/components/**` | `react`, `next`, `src/content/registry`, `src/store/**`, `src/lib/**`, `src/components/**` | Direct imports of `src/engine/**` internals (use `content/registry` & store selectors only) |
| `src/app/**` | `react`, `next`, `src/components/**`, `src/content/registry`, `src/lib/**` | Direct imports of `src/engine/**` internals |
| `scripts/**` | `zod`, `src/content/**`, `src/engine/circuits/**`, Node built-ins | `react`, `next`, `src/components/**`, `src/app/**` |

## 4. Exact Pure Engine Contracts

### 3-state & snapshot types (`src/engine/core/types.ts`)
```ts
type Bit = 0 | 1 | 'X';
type BitVector = readonly Bit[]; // index 0 = LSB; length - 1 = MSB
type ClockEdge = 'none' | 'rising' | 'falling';
type NetSnapshot = Readonly<Record<string, BitVector>>;

interface GateEvent {
  readonly tick: number;
  readonly nodeId: string;
  readonly netId: string;
  readonly prevValue: BitVector;
  readonly nextValue: BitVector;
}

/** Future-proof: R2 Harvard CPU extends cleanly via arbitrary register keys */
type GenericRegisterMap = Readonly<Record<string, BitVector>>;

interface RegisterState extends GenericRegisterMap {
  readonly A_REG: BitVector;
  readonly B_REG: BitVector;
  readonly RES_REG: BitVector;
  readonly FLAG_REG: BitVector; // [3]=Z, [2]=C, [1]=N, [0]=V
}

interface SimulationRun {
  readonly circuitId: string;
  readonly maxTick: number;
  readonly snapshots: readonly NetSnapshot[]; // index = integer tick t (0..maxTick)
  readonly events: readonly GateEvent[];
  readonly finalRegisters: RegisterState;
  readonly settled: boolean; // false iff MAX_TICKS_PER_STEP hit
  readonly warnings: readonly ('oscillation-cap-hit' | 'uninitialized-register')[];
}
```

### Primary runner signature (`src/engine/sim/runner.ts`)
```ts
advanceStimulus(
  circuit: CircuitEngineDef,
  prevSettled: NetSnapshot,
  prevRegisters: RegisterState,
  nextInputs: Readonly<Record<string, BitVector>>,
  clockEdge: ClockEdge
): SimulationRun
```
- **Snapshot `t = 0` invariant**: `nextInputs` are written onto input nets; `prevRegisters` hold their pre-edge values; all combinational internal/output nets still hold `prevSettled` values so every signal change fires visibly at `t >= 1`.
- **Oscillation safety**: `MAX_TICKS_PER_STEP = 128` and `MAX_ZERO_DELAY_ITERATIONS = 64`. If events persist past either cap, stop cleanly, set `settled: false`, append `'oscillation-cap-hit'`, and never throw or hang.
- **Trim rule**: when `settled === true`, `maxTick = lastChangedTick` (trailing unchanged ticks are trimmed). Phase 3 zero-delay mutations are added to `changedThisTick` **before** Phase 4 schedules `delayTicks > 0` fanout.
- **Bit-width boundary check**: mismatched input vector widths throw a descriptive `RangeError` at `advanceStimulus` entry; UI/URL validation guarantees valid widths before calling the engine.
- **Reset priority**: when `RST = [1]`, all 4 registers settle to `0000` at `t = 1` regardless of `clockEdge`.

### CMOS switch-level contract (`src/engine/gates/cmos-xray.ts`)
```ts
type CmosGateType = 'NOT' | 'NAND2' | 'NOR2';
type TransistorState = 'conducting' | 'cutoff' | 'unknown';
type RailPathState = 'on' | 'off' | 'unknown';

interface CmosEvaluation {
  readonly gateType: CmosGateType;
  readonly inputs: readonly Bit[];
  readonly pmos: readonly { readonly id: string; readonly inputIndex: number; readonly state: TransistorState }[];
  readonly nmos: readonly { readonly id: string; readonly inputIndex: number; readonly state: TransistorState }[];
  readonly pullupPath: RailPathState;
  readonly pulldownPath: RailPathState;
  readonly contention: boolean; // pullupPath === 'on' && pulldownPath === 'on'
  readonly floating: boolean;   // pullupPath === 'off' && pulldownPath === 'off'
  readonly output: Bit;
}
```

### Causal cone & diff contracts
- `computeCausalCone(circuit, targetNetId, targetBitIndex?)`: **static topological backward BFS** over `inputs ∪ (causalInputs ?? [])` using `bitDependencies` (auto-targeting `bitIndex = 0` for `width === 1` nets), returning `{ netIds: ReadonlySet<string>, nodeIds: ReadonlySet<string>, netBits: ReadonlySet<string> }`.
- `computeSettledDiff(prevSettled, nextSettled)`: returns `ReadonlySet<string>` of net IDs whose settled `BitVector` differs element-by-element.

## 5. Content Schemas & CI Validation (`src/content/schema.ts`, `scripts/validate-content.ts`)
> **Zod v4 (`4.6.7`) API rules**: `z.record(keySchema, valueSchema)` requires **2 arguments** in TypeScript; read `err.issues` (not removed `err.errors`); avoid removed `errorMap` and deprecated `.flatten()`/`.format()`.

`pnpm validate:content` runs from **Layer 3 onward** and fails the build if:
1. Any `DeviceDef`, `CircuitDef`, or `WalkthroughDef` fails Zod parsing.
2. Any slot references an unknown device ID, mismatched `direction`, or `width` outside `[minWidth, maxWidth]`.
3. Any node references an unknown `netId` or invalid `subCircuitId` / `cmosGateType`.
4. Any `initialState` or preset vector length differs from its target net's `width`.
5. Any walkthrough references a missing circuit, net, slot, device, or exceeds `5` steps.

## 6. Zustand Store Schema (Frozen at Layer 5)
Define **every field** in Layer 5 so Layers 6–11 never alter `src/store/**`:
- `circuitId: string`
- `inputValues: Record<string, BitVector>` (keys: `A`, `B`, `OP`, `REG_MODE`, `CLK`, `RST`)
- `registerState: RegisterState`
- `prevSettledSnapshot: NetSnapshot`
- `currentRun: SimulationRun`
- `slotDevices: Record<string, string>` (`slotId -> deviceId`)
- `viewMode: 'system' | 'schematic' | 'xray'` (default `'system'`)
- `zoomPath: string[]` (empty at top level; `['adder-4bit']` in Level 2; `['NOT']`, `['NAND2']`, or `['NOR2']` in Level 3)
- `xrayGate: CmosGateType` (default `'NOT'` when switching straight to X-Ray tab)
- `xrayInputs: Bit[]` (independent toggleable inputs inside X-Ray view)
- `playback: { tickIndex: number; playing: boolean; clockHz: 0.25 | 0.5 | 1 | 2 | 4; autoRun: boolean }`
- `selectedCausalNet: string | null` (format `'NET_ID'` or `'NET_ID:bitIndex'`)
- `diffEnabled: boolean` (default `false`)
- `pinnedProbes: string[]` (max `4` entries)
- `timingChannels: string[]` (max `8` entries; default `['CLK', 'A_BUS', 'B_BUS', 'ALU_OUT', 'RES_REG', 'FLAG_C']`)
- `timingHistory: NetSnapshot[]` (rolling ring buffer, max `64` entries)
- `activeWalkthrough: { id: string; stepIndex: number } | null`
- `openDrawer: null | 'inspector' | 'walkthrough' | 'timing'` (default `null`)
- `presentMode: boolean` (default `false`)
- `muted: boolean` (default `true`; never auto-persisted as unmuted on fresh loads unless toggled)
- `urlResetNotice: boolean` (true iff any URL parameter was rejected/clamped on load)

## 7. Exact URL Query Schema (`src/lib/url-state.ts`)
| Key | Format / Grammar | Default | Emit rule |
|---|---|---|---|
| `v` | `'1'` | `'1'` | Always emitted when sharing |
| `a` | `/^[01X]{4}$/` (MSB-first) | `'0011'` | Always emitted |
| `b` | `/^[01X]{4}$/` (MSB-first) | `'0100'` | Always emitted |
| `op` | `/^[01X]{3}$/` (MSB-first) | `'000'` | Always emitted |
| `mode` | `'0' \| '1'` | `'0'` | Always emitted |
| `clk` | `'0' \| '1'` | `'0'` | Omitted if `'0'` |
| `rst` | `'0' \| '1'` | `'0'` | Omitted if `'0'` |
| `regs` | `A_REG,B_REG,RES_REG,FLAG_REG` (`^[01X]{4}$` each) | `'XXXX,XXXX,XXXX,XXXX'` | Omitted if all `'XXXX'` |
| `slots` | `slotId:deviceId,...` (validated against compatibility rules) | circuit defaults | Only non-default slots emitted |
| `view` | `'system' \| 'schematic' \| 'xray'` | `'system'` | Omitted if `'system'` (`?view=breadboard` rejected with `urlResetNotice=true`) |
| `zoom` | Slash-separated IDs (e.g. `adder-4bit` or `NAND2`) | `''` | Omitted if empty |
| `taps` | Comma-separated net IDs (max `8`, must exist in circuit) | default 6 channels | Omitted if equal to defaults |
| `wt` | `/^[a-z0-9-]+$/` (validated against `WALKTHROUGHS`, e.g. `wt-01`) | `null` | Omitted if no walkthrough active |
| `present` | `'1'` | `false` | Omitted if `false` |

Unknown keys are ignored silently. Any malformed value for a recognized key falls back to its default and sets `urlResetNotice = true`. **Dual precedence**: full share URLs (`v=1` present) resolve omitted share keys to circuit defaults (never stale `localStorage`); partial URLs without `v` merge over `localStorage` → defaults.

## 8. `localStorage` Schema (`src/lib/storage.ts`)
Every read/write runs inside `try/catch`. Missing or corrupt JSON resets cleanly to defaults.
- **`l1:v1:circuit:<id>`**: `{ version: 1, inputValues, registerState, slotDevices, pinnedProbes, timingChannels }`
- **`l1:v1:ui`**: `{ version: 1, theme: 'light' | 'dark' | 'system', clockHz: 0.25 | 0.5 | 1 | 2 | 4 }`
- **Precedence**: valid URL param → `localStorage` → circuit default.

## 9. Rendering Loop & Error Handling
- **SVG layer** mutates CSS classes/attributes on discrete state changes; never unmounts/remounts geometry during ticks or playback.
- **Canvas 2D `PulseOverlay`** overlays wires with `pointer-events: none`; runs `requestAnimationFrame` only while playback advances pulses, pausing when idle, when `document.hidden === true`, or when `prefers-reduced-motion: reduce`.
- **Canvas 2D `TimingStrip`** redraws only when `timingHistory` or `timingChannels` change.
- **Error boundary** around `WorkspaceShell` renders `"Workspace could not load"` with `data-testid="error-retry"` and `data-testid="error-reset"`.
- **Engine warnings** appear as a quiet amber dot + label inside `TopBar` — never modal dialogs.

## 10. Complete Test-Seam Inventory (`data-testid` & `data-sim-summary`)
- **Home**: `home-circuit-card-<circuitId>`, `home-walkthrough-link-<wtId>`
- **Navigation / View / Zoom**: `view-switch-system`, `view-switch-schematic`, `view-switch-xray`, `zoom-breadcrumb`, `zoom-node-<nodeId>` (unique `zoom-node-reg-4bit` on `reg-res`; `data-zoom-target="reg-4bit"` on `reg-a`/`reg-b`/`reg-flag`), `zoom-in`, `zoom-out`, `zoom-fit`, `xray-gate-NOT`, `xray-gate-NAND2`, `xray-gate-NOR2`, `xray-input-<index>`
- **Slots & Devices**: `slot-<slotId>`, `slot-<slotId>-swap`, `slot-device-option-<deviceId>`, `input-<slotId>-bit-<index>`, `hex-keypad-key-<hex>`, `const-rail-set-<val>`, `buzzer-mute-toggle-<slotId>`, `timing-tap-toggle-<slotId>`, `output-<slotId>`
- **Playback**: `clock-step`, `clock-play`, `clock-rate-select`, `tick-step`, `tick-reset`, `tick-readout`
- **Probes / Analysis / Drawers**: `probe-tooltip`, `inspector-toggle`, `pinned-probe-<netId>`, `timing-toggle`, `timing-strip`, `causal-active`, `diff-toggle`, `walkthrough-toggle`, `walkthrough-card`, `walkthrough-next`, `walkthrough-prev`, `walkthrough-close`
- **Shell / Utility / Errors**: `share-copy`, `present-toggle`, `present-exit`, `reset-setup`, `theme-toggle`, `invalid-url-notice`, `invalid-url-dismiss`, `error-retry`, `error-reset`

**`CircuitStage` `data-sim-summary` JSON schema**:
```ts
{
  circuitId: string;
  viewMode: 'system' | 'schematic' | 'xray';
  zoomPath: string[];
  tickIndex: number;
  maxTick: number;
  settled: boolean;
  clk: '0' | '1' | 'X'; // read from inputValues.CLK[0]
  rst: '0' | '1' | 'X';
  regMode: '0' | '1' | 'X';
  outputs: Record<string, string>; // MSB-first: ALU_OUT, RES_REG, FLAGS, FLAG_C, FLAG_Z
  changedNetsCount: number;
  causalNet: string | null;
  diffEnabled: boolean;
}
```
