# L1: Testing Guide

For the testing agent (Gemini). Antigravity builds; the testing agent independently verifies each layer and writes `reports/layer-<n>-report.md`.

## 1. Strict Rules
1. Verify only the layer under review plus the active automated regression suite.
2. Never edit `src/**` files — add or refine test files only.
3. Never edit golden vectors in `MD files/CIRCUITS.md` or weaken expected assertions to make a failing test pass.
4. Derive unit-test expected values independently (hand calculation or standalone arithmetic/boolean reference), never by copying engine code.
5. Verdict is **`PASS`** only when **100%** of the layer's checklist items pass.

## 2. Command Activation Schedule
| Command | Active From |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Layer 0 onward |
| `pnpm e2e` (`e2e/smoke.spec.ts` only) | Layer 0 onward |
| `pnpm test` (Vitest) | Layer 1 onward (drop `--passWithNoTests` and run `pnpm test:coverage` in CI from Layer 1) |
| `pnpm validate:content` | Layer 3 onward |
| `pnpm e2e` (full suite) | Layer 6 onward |

## 3. Binding Golden Checks (Source: `MD files/CIRCUITS.md` & `MD files/DEVICES.md`)

### `alu-4bit-datapath` 15 settled vectors
| # | Case | `A_BUS` | `B_BUS` | `OP` | `ALU_OUT` | `Z` | `C` | `N` | `V` |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Simple add | `0011` | `0100` | `000` (`ADD`) | `0111` | `0` | `0` | `0` | `0` |
| 2 | Ripple carry max | `1111` | `0001` | `000` (`ADD`) | `0000` | `1` | `1` | `0` | `0` |
| 3 | Signed overflow (+) | `0111` | `0001` | `000` (`ADD`) | `1000` | `0` | `0` | `1` | `1` |
| 4 | Subtract positive | `0111` | `0011` | `001` (`SUB`) | `0100` | `0` | `1` | `0` | `0` |
| 5 | Subtract signed ovf | `1001` | `0100` | `001` (`SUB`) | `0101` | `0` | `1` | `0` | `1` |
| 6 | Subtract borrow | `0011` | `0101` | `001` (`SUB`) | `1110` | `0` | `0` | `1` | `0` |
| 7 | Subtract equal | `0110` | `0110` | `001` (`SUB`) | `0000` | `1` | `1` | `0` | `0` |
| 8 | Bitwise AND | `1100` | `1010` | `010` (`AND`) | `1000` | `0` | `0` | `1` | `0` |
| 9 | Bitwise OR | `1100` | `1010` | `011` (`OR`) | `1110` | `0` | `0` | `1` | `0` |
| 10 | Bitwise XOR | `1100` | `1010` | `100` (`XOR`) | `0110` | `0` | `0` | `0` | `0` |
| 11 | Bitwise NOT | `1010` | `0000` | `101` (`NOT`) | `0101` | `0` | `0` | `0` | `0` |
| 12 | Shift Left | `1011` | `0000` | `110` (`SHL`) | `0110` | `0` | `1` | `0` | `0` |
| 13 | Shift Right | `1011` | `0000` | `111` (`SHR`) | `0101` | `0` | `1` | `0` | `0` |
| 14 | Unknown propagation | `1X10` | `0101` | `010` (`AND`) | `0X00` | `X` | `0` | `0` | `0` |
| 15 | Controlling value | `1X10` | `0001` | `010` (`AND`) | `0000` | `1` | `0` | `0` | `0` |

### Exhaustive, structural & timing checks
- **Primitive gates (`NOT`, `AND2`, `OR2`, `NAND2`, `NOR2`, `XOR2`)**: exhaustive over `{0, 1, 'X'}` (`3` or `9` input combos each); verify 4-`NAND2` `XOR2` equals Kleene `XOR2` on all 9 pairs.
- **CMOS X-Ray (`NOT`, `NAND2`, `NOR2`)**: exhaustive over all `21` rows (`3 + 9 + 9`) in `MD files/CIRCUITS.md` Section 5; assert `pullupPath`/`pulldownPath` (`'on' | 'off' | 'unknown'`), `contention === false`, `floating === false`, and exact `output`.
- **Full Adder `'X'`-masking**: `FA(1, 1, 'X') → sum='X', cout=1`; `FA(0, 0, 'X') → sum='X', cout=0`; `FA(1, 0, 'X') → sum='X', cout='X'`; `FA(1, 'X', 1) → sum='X', cout='X'` (exact gate equation, not majority).
- **Ripple-carry exact timeline (`1111 + 0001`, `REG_MODE=0`, `CLK=0`, `RST=0`)**: verify `t=0` stimulus, `t=2` `C1=1`, `t=4` `C2=1`, `t=6` `C3=1`, `t=8` `C4=1 / ADD_SUM=0000`, `t=10` `ALU_OUT=0000 / FLAG_C_RAW=1 / FLAG_V_RAW=0`, `t=12` `FLAG_Z_RAW=1 / FLAG_N_RAW=0`.
- **Registers & Reset**: power-on registers = `'XXXX'`; rising `CLK` captures `RES_REG=0000` & `FLAG_REG=1100` (`[Z,C,N,V]`) at `t=1`; `REG_MODE=1` executes authentic 1-clock synchronous pipeline; falling `CLK` holds; `RST=1` clears all 4 registers to `'0000'` even simultaneously with rising `CLK`.
- **Oscillation safety**: synthetic combinational feedback loop stops at `MAX_TICKS_PER_STEP = 128`, sets `settled: false`, appends `'oscillation-cap-hit'`, and never throws or hangs.
- **7-segment bitmask**: verify all 16 hex glyphs (`0–9`, `A`, `b`, `C`, `d`, `E`, `F`) plus any-`'X'` (`g` segment only) match `MD files/DEVICES.md` Section 4.

## 4. Property Checks (Vitest)
- **Exhaustive ALU binary sweep**: all `16 × 16 × 8 = 2,048` combinations of `(A, B, OP)` checked against an independent JS reference (including `V = c3 ^ c4`).
- **Determinism**: identical arguments to `advanceStimulus` yield deeply equal `SimulationRun`.
- **Bit-width boundary**: mismatched input vector length throws `RangeError`.
- **Causal cone (static topological backward BFS)**: every structurally upstream net/node of `targetNetId` is included; unrelated downstream or parallel nets are excluded (exact contract from `MD files/DEVICES.md` Section 5).
- **Diff accuracy**: `computeSettledDiff` returns the exact set of net IDs whose settled `BitVector` changed.
- **Zero bad values**: no `NaN`, `Infinity`, or `undefined` bits in any snapshot or `format-bits` output.

## 5. End-to-End Flows (Playwright, `data-testid` from `MD files/ARCHITECTURE.md`)
- **F1**: Workspace opens at `/circuits/alu-4bit-datapath` with zero console errors; System SVG + `PulseOverlay` visible; all drawers collapsed.
- **F2**: Flipping inputs (`input-in-a-bit-*`, `input-in-b-bit-*`, `input-in-op-bit-*`) updates `data-sim-summary.outputs.ALU_OUT`, `out-raw`, and tick counter; `clock-step` latches `RES_REG` and `FLAGS`.
- **F3**: `tick-reset` → `tick-step` advances `tickIndex` cleanly from `0` to `maxTick`; `clock-play` starts and pauses cleanly.
- **F4**: Multi-level zoom: System → Schematic (`zoom-node-*` for all 5 sub-circuits; unique `zoom-node-reg-4bit` on `reg-res`) → CMOS X-Ray (`NOT`, `NAND2`, `NOR2`) → `zoom-breadcrumb` back upward; `data-sim-summary.outputs` invariant across views.
- **F5**: Slot swap: swap `out-res` among `seven-seg-hex`, `led-bar`, `value-readout` via `slot-out-res-swap`; incompatible devices absent; `ALU_OUT`/`RES_REG` unchanged; `buzzer-ind` muted by default; `const-rail` injects `'X'` end to end.
- **F6**: Hover shows `probe-tooltip` (all 5 formats); pin up to `4` probes (`pinned-probe-*`, 5th blocked cleanly); click output activates `causal-active` & dims unrelated nets to `22%`; `diff-toggle` marks changed nets.
- **F7**: `timing-toggle` opens `timing-strip`; stepping appends crisp Canvas waveforms and caps history at `64` ticks.
- **F8**: `WT-01`–`WT-06` load deterministic presets, views, zooms, and notes (`walkthrough-card`, `walkthrough-next`, `walkthrough-prev`, `walkthrough-close`) without locking controls.
- **F9**: `share-copy` URL opened in a fresh context restores exact state (Layer 6: inputs, `mode`, `present`; Layer 9+: `slots`, `view`, `zoom`; Layer 10+: `taps`).
- **F10**: Corrupted/unknown URL query params revert to defaults and show `invalid-url-notice` (dismissible via `invalid-url-dismiss`).
- **F11**: Present mode (`present-toggle` & `?present=1`): secondary chrome hidden, base text `>= 20 px`, targets `>= 56 px`, canvas `>= 60%` width, `Esc` / `present-exit` exits cleanly.
- **F12**: Keyboard-only run across switches, view tabs, slot popovers, playback pill, drawers, and `Esc` with visible focus ring.
- **F13**: Viewports `375×812`, `768×1024`, `1280×800`: zero horizontal scroll, clean bottom sheets on phone, no overlapping labels.
- **F14**: Light/dark `theme-toggle` readable; WCAG contrast matches `MD files/DESIGN.md` (`>= 4.5:1` text, `>= 3:1` control boundaries/signals).
- **F15**: Emulated `prefers-reduced-motion: reduce` stops pulse bead animations while retaining crisp static state colors, dashes, halos, and glyphs.
- **F16**: Minimalism audit: drawers default collapsed, canvas occupies `>= 85%` of `1280×800` desktop viewport, zero redundant borders/banners/toolbars, zero breadboard visuals or copy (only `url-state.ts` rejects `?view=breadboard`).

## 6. Performance Protocol (Chrome DevTools, Layers 6 and 12)
- CPU throttled **`4×`**.
- Auto-run `alu-4bit-datapath` at `4 Hz` while toggling inputs and panning/zooming for `5 s`.
- **Pass**: zero long tasks `> 50 ms`, frame time **`< 16.7 ms` p95**, zero console errors/warnings, SVG nodes not unmounted/recreated per frame.

## 7. Layer Verification Checklist
| Layer | Required Checks |
|---|---|
| 0 | `lint`, `typecheck`, `build`, `e2e/smoke.spec.ts` green locally & CI; deliberate boundary violation fails `lint`; starter deploys. |
| 1 | Exhaustive 6-gate & 21-row CMOS tables; `format-bits` `'X'` rules; `>= 95%` coverage on `core` & `gates`. |
| 2 | 15 golden vectors, `2,048`-case ALU sweep, `FA` `'X'`-masking, exact `t=0..12` ripple timeline, `RST` priority, `REG_MODE=1` pipeline, oscillation cap, static BFS causal cone, diff. |
| 3 | `validate:content` passes valid data & rejects bad device/direction/`dip-bank-4` on 3-bit slot/net/zoom/preset/step-count; 7-seg bitmask test; CI active. |
| 4 | Light/dark primitive preview (removed pre-merge); contrast verified; `>= 44 px` targets; `TopBar` slots work. |
| 5 | Full URL round trip (incl. `'X'`, `slots`, `zoom`, `taps`, `present=1`); invalid/unknown keys; precedence URL → `localStorage` → defaults; throwing storage safe. |
| 6 | `F1`–`F3`, `F9` (inputs/`mode`/`present`), `F10`, `F12`–`F14`, `F16` + 404 route + Section 6 perf profile. |
| 7 | `F4` (System ↔ Schematic + all 5 sub-circuits), tick-by-tick ripple visual check, output consistency. |
| 8 | All 21 CMOS X-Ray states visually & programmatically verified for `NOT`/`NAND2`/`NOR2`; default `NOT` entry; keyboard return. |
| 9 | `F5`, `F6`, full `F9` (with `slots`), muted buzzer invariant, `const-rail` `'X'` propagation end to end. |
| 10 | `F7`, `F8` (`WT-01`–`WT-06`), full `F9` (with `taps`), `64`-tick bounded history. |
| 11 | Home links & minimalism; `F11` (`?present=1`, sizes, `Esc`). |
| 12 | Full Section 6 perf; `F12`–`F16`; Chrome DevTools a11y audit zero violations; zero console errors. |
| 13 | CI green on `main`; production URL smoke E2E passes; `MD files/PRD.md` Section 7 satisfied. |

## 8. Report Format (`reports/layer-<n>-report.md`)
Include: Layer, branch, commit hash, date; table of Check ID, Description, `PASS`/`FAIL`, Evidence (command output, test name, screenshot path); for each `FAIL`: exact test name, repro steps, expected vs actual; final Verdict (`PASS` or `FAIL`).
