# L1: Build Layers

## Global Rules
1. One layer = one branch (`layer/<n>-<slug>`) = one pull request.
2. Touch **only** the layer's `Allowed paths`. Any change outside requires owner approval first.
3. The next layer begins only after `reports/layer-<n>-report.md` says `PASS` and `MD files/STATUS.md` is updated.
4. Fix all failures completely inside the current layer. Zero deferred fixes.
5. No packages beyond `MD files/TECH_STACK.md`. Check Context7 before calling any library API.
6. Golden vectors, truth tables, and timelines in `MD files/CIRCUITS.md` and `MD files/DEVICES.md` are binding truth for tests.
7. Vertical slice ships at **Layer 6** (with an owner review gate) to prove engine, schema, store, SVG/Canvas, playback, and Playwright end-to-end before expanding views, devices, and walkthroughs.

## Layer Map
| # | Layer | Depends on | Active Checks | MCPs |
|---|---|---|---|---|
| 0 | Scaffold and tooling | none | lint, typecheck, build, smoke e2e | GitHub, Context7, Playwright |
| 1 | Engine core, gates & CMOS X-Ray | 0 | + unit test (`>= 95%` coverage) | Context7 |
| 2 | Blocks, scheduler, analysis & starter circuit | 1 | + full ALU & timing tests | Context7 |
| 3 | Content schemas, device catalog & registry | 2 | + `validate:content` (from L3 on) | Context7 |
| 4 | Design tokens & minimal UI primitives | 0 | lint, typecheck, build, preview check | Figma, Context7, Playwright |
| 5 | State, URL, persistence & share | 3, 4 | + store/URL/storage tests | Context7 |
| 6 | Vertical slice: System workspace & playback | 1–5 | + full `e2e` (from L6 on) + perf | Playwright, Chrome DevTools |
| 7 | Schematic view & multi-level zoom | 6 | full suite + `F4` | Playwright |
| 8 | CMOS Transistor X-Ray view | 7 | full suite + X-Ray checks | Playwright |
| 9 | Full I/O devices, probes, causal cone & diff | 6–8 | full suite + `F5`, `F6` | Playwright |
| 10 | Timing strip (Canvas 2D) & walkthroughs | 9 | full suite + `F7`, `F8` | Playwright |
| 11 | Minimal Home & Present mode | 10 | full suite + `F11` | Playwright |
| 12 | Polish, minimalism & hardening | 11 | full suite + `F12`–`F16` + perf + a11y | Chrome DevTools, Playwright |
| 13 | Release | 12 | CI green + prod smoke E2E | GitHub |

---
## Layer 0: Scaffold and tooling
- **Do**: Next.js (App Router) with TypeScript `strict: true`, Tailwind CSS v4 (`@import "tailwindcss";` + `@theme inline`), shadcn/ui base, MDX + KaTeX config (`@next/mdx`, `remark-math`, `rehype-katex`, `katex`, `@types/mdx`) wired in `next.config.*` + single `katex/dist/katex.min.css` import in `src/app/layout.tsx`, ESLint enforcing the exact import-boundary matrix in `MD files/ARCHITECTURE.md`, Prettier, Vitest (`passWithNoTests: false` locked; CI uses `--passWithNoTests` in L0 only), Playwright (with `e2e/smoke.spec.ts`), pnpm scripts (`dev`, `lint`, `typecheck`, `test`, `e2e`, `validate:content`, `build`), GitHub Actions CI, Vercel deploy, empty folder skeleton matching `MD files/ARCHITECTURE.md`. Record pinned versions in `MD files/TECH_STACK.md`.
- **Allowed paths**: repo root config files (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.json`, `next.config.*`, `eslint.config.*`, `.prettierrc*`, `.prettierignore`, `.gitignore`, `.gitattributes`, `vitest.config.*`, `playwright.config.*`, `postcss.config.mjs`), `.github/**`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/icon.svg`, `src/app/page.tsx` (minimal starter shell), `src/mdx-components.tsx`, `e2e/smoke.spec.ts`, empty skeleton dirs, `MD files/TECH_STACK.md` (Section 7 version table only).
- **Accepted when**: `lint`, `typecheck`, `build`, and `e2e/smoke.spec.ts` pass locally and in CI; starter route deploys; a deliberate boundary-violating import fails `pnpm lint`.

## Layer 1: Engine core, gates & CMOS X-Ray
- **Do**: `src/engine/core/` (`types.ts`, `logic3.ts`, `format-bits.ts` with exact LSB-first indexing & MSB-first string helpers) and `src/engine/gates/` (`primitives.ts` for `NOT`, `AND2`, `OR2`, `NAND2`, `NOR2`, `XOR2`; `cmos-xray.ts` returning `TransistorState` & `RailPathState: 'on' | 'off' | 'unknown'`).
- **Allowed paths**: `src/engine/core/**`, `src/engine/gates/**`.
- **Accepted when**: exhaustive `{0, 1, 'X'}` truth tables pass for all 6 gates; all 21 CMOS rows (`NOT` 3, `NAND2` 9, `NOR2` 9) match `MD files/CIRCUITS.md`; `format-bits` handles `'X'` per Section 1 rule 5; `>= 95%` line coverage on `core` and `gates`.

## Layer 2: Blocks, scheduler, analysis & starter circuit
- **Do**: `full-adder.ts`, `alu-4bit.ts`, `mux.ts`, `register.ts`, `flags.ts`; deterministic tick `scheduler.ts` (`MAX_TICKS_PER_STEP = 128`, `MAX_ZERO_DELAY_ITERATIONS = 64`, `lastChangedTick` trim) & `advanceStimulus` in `runner.ts`; static topological backward-BFS `causal-cone.ts` (`bitDependencies` + 1-bit auto-targeting); settled `diff.ts`; single-source-of-truth `src/engine/circuits/alu-4bit-datapath.ts` (all 5 sub-circuits + `layouts.system` `1200×680` / `layouts.schematic` `1200×660`) and `src/engine/circuits/index.ts`.
- **Allowed paths**: `src/engine/blocks/**`, `src/engine/sim/**`, `src/engine/circuits/**`.
- **Accepted when**: all 15 golden vectors, exact `1111 + 0001` tick timeline (`t=0,2,4,6,8,10,12`), `2,048`-case exhaustive binary ALU sweep, Full Adder `X`-masking checks, `REG_MODE=0/1` pipeline semantics, `RST=1` priority over `CLK`, `XXXX` power-on registers, oscillation cap warning, causal cone, and diff tests all pass.

## Layer 3: Content schemas, device catalog & registry
- **Do**: Zod schemas in `src/content/schema.ts` (**Zod v4**: 2-arg `z.record(k, v)`, `err.issues`), all 16 `DeviceDef`s + compatibility helpers in `src/content/devices.ts` (including exact 7-seg bitmask table from `MD files/DEVICES.md`), walkthrough metadata configs `wt-01.ts`–`wt-06.ts`, unified `src/content/registry.ts`, and `scripts/validate-content.ts` wired into CI.
- **Allowed paths**: `src/content/schema.ts`, `src/content/devices.ts`, `src/content/walkthroughs/*.ts`, `src/content/walkthroughs/*.test.ts`, `src/content/*.test.ts`, `src/content/registry.ts`, `scripts/**`.
- **Accepted when**: `pnpm validate:content` passes on real data and fails with clear errors on bad device ID, wrong direction, `dip-bank-4` on a 3-bit slot, unknown net ID, bad zoom target, mismatched preset width, or `> 5` walkthrough steps; 7-seg bitmask unit test covers all 16 hex glyphs + `'X'`.

## Layer 4: Design tokens & minimal UI primitives
- **Do**: Export dual-mood tokens and minimalist frames in Figma (`Figma MCP`), apply WCAG-verified tokens from `MD files/DESIGN.md` to `src/app/globals.css` (Tailwind v4 `@theme inline`), load fonts via `next/font`, build `AppShell`, `TopBar` (accepting `leftSlot`, `centerSlot`, `rightSlot` so Layer 7 never edits `layout`), `ThemeToggle`, `PresentToggle`, minimal shadcn primitives, and `src/lib/format.ts`.
- **Allowed paths**: `src/components/ui/**`, `src/components/layout/**`, `src/app/globals.css`, `src/lib/format.ts`, temporary `src/app/dev-preview/**` (**must be deleted before submitting PR**).
- **Accepted when**: all primitives render cleanly in light & dark on preview route (removed before merge); measured contrast meets `MD files/DESIGN.md`; `>= 44 px` touch targets; required `data-testid` hooks exist.

## Layer 5: State, URL, persistence & share
- **Do**: Freeze complete Zustand store schema from `MD files/ARCHITECTURE.md` Section 6 (`src/store/workspace-store.ts`), exact Zod URL serializer/parser (`src/lib/url-state.ts`, Section 7 incl. `?wt=`, rejecting `?view=breadboard`, dual precedence), `try/catch` `localStorage` wrapper (`src/lib/storage.ts`, Section 8), `ShareButton.tsx` (with `"Link copied"` toast only), and `UrlNotice.tsx`.
- **Allowed paths**: `src/store/**`, `src/lib/url-state.ts`, `src/lib/storage.ts`, `src/lib/*.test.ts`, `src/components/workspace/ShareButton.tsx`, `src/components/workspace/UrlNotice.tsx`.
- **Accepted when**: full URL round-trip matches identically (including `'X'` bits, non-default `slots`, `zoom`, `taps`, `present=1`); unknown keys silently ignored; bad keys trigger `urlResetNotice`; precedence URL → `localStorage` → defaults holds; throwing `localStorage` never crashes.

## Layer 6: Vertical slice — System workspace & playback
- **Do**: `WorkspaceShell` (with error boundary + `error-retry`/`error-reset`), `CircuitStage` (SVG + Canvas 2D `PulseOverlay` + `data-sim-summary` with `clk` from `inputValues.CLK[0]`), `SystemView` (clean matte monochrome IC blocks with pin-1 corner dots, neat orthogonal wires, subtle dot grid — zero breadboard visuals; `onZoomNode` hook wired now; unique `zoom-node-reg-4bit` on `reg-res`), `PlaybackBar`, core I/O devices (`dip-bank-4`, `toggle-switch`, `push-button`, `clock-gen`, `led-discrete`, `led-bank`, `seven-seg-hex`, `flag-lamps`, `value-readout`, plus `toggle-bank` and `led-bar` defaults), `/circuits/[id]/page.tsx`, and `src/app/not-found.tsx`.
- **Allowed paths**: `src/components/workspace/**`, `src/components/canvas/CircuitStage.tsx`, `src/components/canvas/SystemView.tsx`, `src/components/canvas/PulseOverlay.tsx`, `src/components/devices/**` (core 9 + `toggle-bank` & `led-bar` + slot wrappers), `src/app/circuits/[id]/page.tsx`, `src/app/not-found.tsx`, `e2e/vertical-slice.spec.ts`.
- **Accepted when**: `F1`–`F3`, `F9` (inputs, `mode`, `present`), `F10`, `F12`–`F14`, `F16` pass; `data-sim-summary` matches engine outputs; unknown circuit ID renders calm 404; Chrome DevTools `4×` CPU profile meets `< 16.7 ms` p95 frame time.
- **Gate**: **Owner reviews the live vertical slice (minimalism, clarity, pulse speed, light & dark themes, phone & desktop) before Layer 7 starts.**

## Layer 7: Schematic view & multi-level zoom
- **Do**: `SchematicView` (top-level + all 5 sub-circuits: `adder-4bit`, `logic-unit-4bit`, `mux-8to1`, `flag-unit`, `reg-4bit`), `BreadcrumbBar` (mounted inside `TopBar` `leftSlot`), view switcher (`System` / `Schematic`), click-to-zoom, zoom corner pill (`zoom-in`, `zoom-out`, `zoom-fit`).
- **Allowed paths**: `src/components/canvas/SchematicView.tsx`, `src/components/workspace/BreadcrumbBar.tsx`, `src/components/workspace/WorkspaceShell.tsx`, `src/components/canvas/CircuitStage.tsx`, `e2e/schematic-zoom.spec.ts`.
- **Accepted when**: `F4` passes across System ↔ top Schematic ↔ all 5 sub-circuits; ripple-carry `FA0..FA3` pulses visually tick by tick; `data-sim-summary.outputs` matches System view identically.

## Layer 8: CMOS Transistor X-Ray view
- **Do**: `CmosXrayView` rendering exact `VDD`, `pMOS` pull-up, output junction, `nMOS` pull-down, and `GND` stacks for `NOT`, `NAND2`, and `NOR2` with inline 3-pill selector (`NOT` default when opened directly from `X-Ray` tab) and independent toggleable inputs (`0 / 1 / X`). Wire click-to-zoom from `NOT`, `NAND2`, and `NOR2` gates in `SchematicView`.
- **Allowed paths**: `src/components/canvas/CmosXrayView.tsx`, `src/components/canvas/SchematicView.tsx`, `src/components/canvas/CircuitStage.tsx`, `src/components/workspace/WorkspaceShell.tsx`, `e2e/cmos-xray.spec.ts`.
- **Accepted when**: all 21 CMOS input combinations match `cmos-xray.ts` visually and via `data-sim-summary`/aria labels; keyboard navigation returns smoothly upward via breadcrumb.

## Layer 9: Full I/O devices, probes, causal cone & diff
- **Do**: Remaining 5 devices (`hex-keypad`, `const-rail`, `logic-probe-pill`, muted-by-default `buzzer-ind`, `timing-tap`), arrow-key polish on `toggle-bank`/`led-bar`, `SlotSwapPopover` on all slots, hover `ProbeTooltip`, collapsible `PinnedProbesDrawer` (max `4` probes), static upstream causal-cone highlight/dim (`22%`), and what-if diff halo overlay.
- **Allowed paths**: `src/components/devices/**`, `src/components/inspector/ProbeTooltip.tsx`, `src/components/inspector/PinnedProbesDrawer.tsx`, `src/components/canvas/**`, `src/components/workspace/WorkspaceShell.tsx`, `e2e/devices-probes.spec.ts`.
- **Accepted when**: `F5`, `F6`, and full `F9` (including non-default `slots`) pass; incompatible devices never appear in popovers; `const-rail` `'X'` injection flows end to end; `buzzer-ind` stays strictly muted unless toggled; causal cone & diff match engine outputs exactly.

## Layer 10: Timing strip (Canvas 2D) & guided walkthroughs
- **Do**: Collapsible `TimingStrip` (Canvas 2D rolling digital logic analyzer, max `8` channels, bounded `64`-tick buffer, `160 px` height) and non-blocking `WalkthroughCard` with MDX content (`<= 2` sentences/step) for `WT-01`–`WT-06`.
- **Allowed paths**: `src/components/canvas/TimingStrip.tsx`, `src/components/inspector/WalkthroughCard.tsx`, `src/content/walkthroughs/*.mdx`, `src/components/workspace/WorkspaceShell.tsx`, `e2e/timing-walkthroughs.spec.ts`.
- **Accepted when**: `F7`, `F8`, and full `F9` (including `taps`) pass across `WT-01`–`WT-06`; history stays capped at `64` entries; walkthroughs never lock user controls or trap focus.

## Layer 11: Minimal Home & Present mode
- **Do**: Ultra-minimal Home page (`/`) — wordmark `L1`, one-line purpose, single active circuit card (`alu-4bit-datapath`), quiet links to `WT-01`–`WT-06`; complete Present mode via `data-present="true"` (`>= 20 px` base text, `>= 56 px` targets, `>= 90%` canvas / `>= 60%` width floor, hidden secondary chrome, `Esc` exits, `?present=1` URL entry).
- **Allowed paths**: `src/app/page.tsx`, `src/components/layout/**`, `src/components/workspace/**`, `src/app/globals.css` (present-mode rules only), `e2e/home-present.spec.ts`.
- **Accepted when**: Home contains zero clutter and every link navigates cleanly; `F11` passes on desktop and phone.

## Layer 12: Polish, minimalism & hardening
- **Do**: Responsive audit (`375×812`, `768×1024`, `1280×800`), keyboard/a11y audit, `prefers-reduced-motion` pass, `4×` CPU performance audit, copy/typo pass, error boundary & URL notice polish, and strict **minimalism audit** (strip any redundant border, label, or chrome).
- **Allowed paths**: any `src/**` file — bug fixes, cleanup, and polish only (zero new features).
- **Accepted when**: `F12`–`F16` + Section 6 performance profile pass across all routes/views; zero console errors or warnings; Chrome DevTools a11y audit clean; visual minimalism verified.

## Layer 13: Release
- **Do**: Full CI run on `main`, production build & Vercel deploy, smoke E2E against production URL, sync docs (`MD files/STATUS.md` + version table check), tag `v1.0.0`.
- **Allowed paths**: `MD files/**`, deploy config.
- **Accepted when**: CI green on `main`; production smoke E2E passes end to end; every criterion in `MD files/PRD.md` Section 7 is verified.
