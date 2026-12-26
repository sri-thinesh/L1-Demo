# L1

Interactive VLSI signal-flow visualizer — an ultra-minimalistic, calm circuit visualizer built for learning VLSI from the basics and teaching live in class (website only).

## Release 1
- **Circuit-agnostic schema** with one concrete reference blueprint: **4-bit ALU & Register Datapath** (`alu-4bit-datapath`).
- **3-level zoom**: System / Block view → Logic Gate Schematic view (5 sub-circuits) → Switch-level CMOS Transistor X-Ray view (`NOT`, `NAND2`, `NOR2`).
- **16 pluggable I/O devices** (`7` input, `9` output) with strict direction and bit-width compatibility.
- **5 creative 2D visualizers**: animated signal pulses & propagation ticks, multi-format value probes (`Bin / Hex / Unsigned / Signed / 3-State`), view switcher, Canvas 2D logic-analyzer timing strip, static causal-cone highlighter & what-if diff.
- **6 optional guided walkthroughs** (`WT-01`–`WT-06`), zero quizzes in Release 1.
- **Share URL, `localStorage` persistence, and classroom Present mode** (`?present=1`). 100% client-side.

## Stack
Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui, Zustand, custom SVG + Canvas 2D, MDX + KaTeX (`@next/mdx`, `remark-math`, `rehype-katex`), Zod, Vitest, Playwright, ESLint, Prettier, pnpm, GitHub Actions, Vercel. See `MD files/TECH_STACK.md`.

## Commands
```text
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm validate:content   # active from Layer 3 onward
pnpm test               # active from Layer 1 onward
pnpm e2e                # smoke in Layer 0; full suite from Layer 6 onward
pnpm build
```
*(Windows note: if `pnpm` is not on `PATH` or PowerShell blocks `.ps1` shims, run `corepack.cmd pnpm <cmd>`.)*

## Docs (12 files — sole documentation root: `MD files/`)
1. `MD files/README.md` — overview, commands, and reading order
2. `MD files/PRD.md` — product requirements, audience, minimalism mandate, scope
3. `MD files/TECH_STACK.md` — approved stack, MDX/KaTeX packages, MCP schedule
4. `MD files/CIRCUITS.md` — bit ordering, `alu-4bit-datapath`, gate/CMOS truth tables, tick timeline, 15 golden vectors
5. `MD files/DEVICES.md` — 16 I/O devices, compatibility rules, 7-seg bitmask table, probes & causal cone
6. `MD files/WALKTHROUGHS.md` — `WT-01`–`WT-06` deterministic presets and step specs
7. `MD files/ARCHITECTURE.md` — layout, ESLint boundary matrix, engine/store/URL/storage contracts, test IDs
8. `MD files/DESIGN.md` — minimalism rules, WCAG-verified dual-mood tokens, geometry, Present mode
9. `MD files/LAYERS.md` — Layers `0`–`13`, exact `Allowed paths`, acceptance criteria, review gates
10. `MD files/TESTING.md` — independent verification rules, golden checks, `F1`–`F16`, performance budget
11. `MD files/AGENTS.md` — hard rules for the coding agent (Antigravity)
12. `MD files/STATUS.md` — current progress and upcoming gates

## Workflow
The coding agent (Antigravity) builds one layer per branch and PR. The testing agent (Gemini) independently verifies each layer and writes `reports/layer-<n>-report.md`. The next layer starts only after a `PASS` and owner confirmation.
