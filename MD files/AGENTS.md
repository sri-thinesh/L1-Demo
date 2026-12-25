# AGENTS.md: Rules for the Coding Agent (Antigravity)

## Project
**L1**: ultra-minimalistic, interactive VLSI signal-flow visualizer (`alu-4bit-datapath` starter blueprint, website only) with pluggable I/O slots, 3-level zoom (System → Schematic → switch-level CMOS X-Ray), discrete propagation ticks, Canvas 2D logic-analyzer timing strip, static causal cone, what-if diff, and 6 optional guided walkthroughs.

## Before Coding
1. Read `Current layer` in `MD files/STATUS.md` (unless the owner specifies the layer).
2. Read only `MD files/LAYERS.md` (your layer) plus the specific docs it references (`CIRCUITS.md`, `DEVICES.md`, `WALKTHROUGHS.md`, `ARCHITECTURE.md`, `DESIGN.md`). All 12 planning docs live solely in `MD files/`.
3. Query Context7 before using any library API.

## Hard Rules
- **Scope lock**: modify **only** the `Allowed paths` of the current layer. Never edit `reports/**` or golden vectors in `MD files/CIRCUITS.md`. Stop and ask if something outside `Allowed paths` must change.
- **Dependency lock**: zero packages outside `MD files/TECH_STACK.md` (no `uPlot`, no React Flow, no extra graph libraries). TypeScript `strict: true`, zero `any`.
- **Engine purity**: zero React, Next.js, Zod, or DOM globals in `src/engine/**`. Use `Bit = 0 | 1 | 'X'`, LSB-first `BitVector`, deterministic event scheduling, and `MAX_TICKS_PER_STEP = 128`. Respect the ESLint matrix in `MD files/ARCHITECTURE.md`.
- **Thin UI**: components never compute gate outputs, carry bits, flags, 7-seg masks, or CMOS conduction states.
- **Strict minimalism**: obey `MD files/DESIGN.md` — `>= 85%` open canvas on desktop, collapsed drawers by default, WCAG-verified tokens only, zero extra borders/badges/chrome, buzzer audio strictly muted by default.
- **Website-only scope**: zero breadboard visuals, physical build guides, wiring specs, or unverified IC pinout numbers.
- **Copy hygiene**: never emit unfinished stubs, dead comments, or temporary preview routes on any submitted branch.
- **Exact test seams**: implement all required `data-testid` attributes and `data-sim-summary` from `MD files/ARCHITECTURE.md`.
- **Ambiguity rule**: if two docs disagree or a detail is unclear, stop and ask the owner — never guess.
- **One layer per branch and PR**. Do not start the next layer.

## Git
- Branch: `layer/<n>-<slug>`. Small focused commits prefixed `L<n>:`.
- PR body lists changed files and every acceptance item from `MD files/LAYERS.md` with its verification status.

## Pre-Submit Verification (Matches Layer Activation)
- **Layer 0+**: `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm e2e` (`e2e/smoke.spec.ts`).
- **Layer 1+**: add `pnpm test`.
- **Layer 3+**: add `pnpm validate:content`.
- **Layer 6+**: full `pnpm e2e` suite.
Every active check must exit `0` with zero failures.

## MCP Schedule
- **Context7**: every layer before calling library APIs.
- **GitHub**: every layer (branches, PRs, CI).
- **Playwright**: Layers `0` (smoke), `4`, `6`–`12`.
- **Figma**: **Layer 4 only**.
- **Chrome DevTools**: **Layers 6 and 12 only**.
Disable unused MCPs to conserve credits.

## Handoff
Update **only** your layer's row in `MD files/STATUS.md` (`built (awaiting test)`, branch, PR link). The testing agent independently verifies and writes `reports/layer-<n>-report.md`.
