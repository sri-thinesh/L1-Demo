# L1: Tech Stack

Rule: add **no library** outside this table without explicit owner approval. Pinned exact versions are recorded at **Layer 0** (checked via Context7) in Section 7.

## 1. Approved Stack
| Area | Choice | Role |
|---|---|---|
| Framework | Next.js (App Router) | Static routing, SSR/static generation for `/circuits/[id]`, Vercel deploys |
| Language | TypeScript (`strict: true`, no `any`) | Compile-time safety for bit widths, nets, and engine contracts |
| Styling | Tailwind CSS v4 (CSS-first `@theme inline`) + shadcn/ui (`clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `@radix-ui/*`) | Token-driven dual-mood minimal UI primitives (owner-approved) |
| State | Zustand | Single client workspace store |
| Simulation engine | Pure TypeScript (zero React/DOM/Zod) | Event-driven 3-state logic (`0`/`1`/`'X'`), propagation ticks, CMOS evaluator |
| Circuit & X-Ray rendering | Custom SVG | Resolution-independent System, Schematic, and CMOS X-Ray diagrams |
| Pulses & Timing Strip | Canvas 2D | Animated signal pulse overlay and rolling digital logic-analyzer strip |
| MDX & Equations | `@next/mdx`, `@types/mdx`, `remark-math`, `rehype-katex`, `katex` | Short walkthrough notes with clean Boolean/two's-complement math |
| Schemas & CLI | Zod + typed TS configs + `tsx` | Runtime validation of URL state, `localStorage`, circuits, devices, walkthroughs |
| Unit tests | Vitest + `@vitest/coverage-v8` | Exhaustive gate/CMOS tables, golden vectors, property sweeps, coverage |
| End-to-end tests | Playwright | Interactive flows `F1`–`F16`, zoom, swaps, share URL, minimalism |
| Lint / format | ESLint, Prettier | Enforced import boundaries (`MD files/ARCHITECTURE.md`) and formatting |
| Package manager | pnpm | Fast, strict lockfile |
| CI | GitHub Actions | Automated verification on every branch and PR |
| Hosting | Vercel | Production deploy + preview deployments |

## 2. Data and Persistence
Zero backend, database, or auth. Browser `localStorage` stores last setup and UI preferences (`try/catch` guarded). URL query parameters carry shareable circuit state (`present=1` supported).

## 3. Pure Engine Capabilities
No analog differential equations and no SPICE matrix solver:
- **3-state logic**: Kleene + controlling-value tables for `NOT`, `AND2`, `OR2`, `NAND2`, `NOR2`, `XOR2`.
- **Event-driven tick scheduler**: integer `delayTicks`, deterministic FIFO per tick, snapshot history, `MAX_TICKS_PER_STEP = 128` safety cap.
- **Composite blocks**: Full Adder, 4-bit Ripple-Carry Adder (`SUB_EN`), 4-bit Logic Unit, 8:1 Mux (`NOT`+`NAND2`), Flag Unit (`Z/C/N/V`), D Flip-Flop & 4-bit Register (active-HIGH async reset dominating clock).
- **CMOS X-Ray evaluator**: switch-level `pMOS`/`nMOS` states + `'on' | 'off' | 'unknown'` rail connectivity for `NOT`, `NAND2`, `NOR2`.
- **Graph & format utilities**: static topological backward-BFS causal cone, settled snapshot diff, `BitVector` conversions (`bin`, `hex`, `unsigned`, `signed`, `3-state`).

## 4. MCP Tools for the Coding Agent
| MCP | Purpose | Active Layers |
|---|---|---|
| Context7 | Current API docs for every approved package | Every layer before coding library calls |
| GitHub | Branches, pull requests, CI status | Every layer |
| Playwright | Quick visual/flow verification while building UI | Layers 0 (smoke), 4, 6–12 |
| Chrome DevTools | 4× CPU frame timing, console errors, a11y audit | **Layers 6 and 12** |
| Figma | Dual-mood variable tokens & minimalist frames | **Layer 4 only** |

Disable unused MCPs per layer to conserve credits.

## 5. Deferred (Beyond Release 1)
- **4th logic state `'Z'` (high-impedance)**: reserved for shared-bus CPU candidate circuit.
- **Three.js / WebGL**: reserved for a future 3D silicon/chip layer stack view.
- **Web Workers**: only if a future large circuit exceeds the `16.7 ms` p95 frame budget.
- **Supabase / backend**: only if accounts or cloud boards are ever requested.

## 6. Rejected
- `uPlot` (replaced by custom Canvas 2D digital logic-analyzer strip).
- React Flow / `@xyflow/react` (fixed topology + custom SVG/Canvas pulse rendering is leaner and calmer).
- Redux, Storybook, `math.js`, SPICE-style solvers.

## 7. Version Table
Populated at Layer 0 scaffold time (verified via Context7).
| Package | Version |
|---|---|
| (recorded at Layer 0) | |
