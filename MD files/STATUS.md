# L1: Status

**Current layer**: 13 (Release 1 `v1.0.0` shipped)

## Status Values
`not started` · `building` · `built (awaiting test)` · `testing` · `failed` · `passed` · `done (owner confirmed)`

## Ownership
- **Builder (Antigravity)**: updates `built (awaiting test)`, branch, and PR link on its layer row only.
- **Tester (Gemini)**: updates `passed` or `failed` and links `reports/layer-<n>-report.md`.
- **Owner**: sets `done (owner confirmed)` and advances `Current layer`.

## Layers
| # | Layer | Status | Branch | PR | Report | Notes |
|---|---|---|---|---|---|---|
| 0 | Scaffold and tooling | done (owner confirmed) | `layer/0-scaffold` | [#1](https://github.com/sri-thinesh/L1-Demo/pull/1) | | Merged `a1f55d2`; CI green |
| 1 | Engine core, gates & CMOS X-Ray | done (owner confirmed) | `layer/1-engine-core` | [#2](https://github.com/sri-thinesh/L1-Demo/pull/2) | | Merged `30ed210`; `100%` coverage |
| 2 | Blocks, scheduler, analysis & starter circuit | done (owner confirmed) | `layer/2-engine-alu` | [#3](https://github.com/sri-thinesh/L1-Demo/pull/3) | | Merged `c2fa74a`; 14 files / 55 tests; 100% core & gates coverage |
| 3 | Content schemas, device catalog & registry | done (owner confirmed) | `layer/3-content-registry` | [#4](https://github.com/sri-thinesh/L1-Demo/pull/4) | | Merged `f5d3a3a`; `validate:content` active; 17 files / 65 tests |
| 4 | Design tokens & minimal UI primitives | done (owner confirmed) | `layer/4-design-tokens-ui` | [#5](https://github.com/sri-thinesh/L1-Demo/pull/5) | | Merged `ebb9454`; Figma MCP + WCAG contrast verified |
| 5 | State, URL, persistence & share | done (owner confirmed) | `layer/5-state-url-storage` | [#6](https://github.com/sri-thinesh/L1-Demo/pull/6) | | Merged `0fcfeb0`; store frozen; 20 files / 76 tests |
| 6 | Vertical slice: System workspace & playback | done (owner confirmed) | `layer/6-vertical-slice` | [#7](https://github.com/sri-thinesh/L1-Demo/pull/7) | | Merged `3edb93c`; **owner review gate** passed; 5/5 E2E |
| 7 | Schematic view & multi-level zoom | done (owner confirmed) | `layer/7-schematic-zoom` | [#8](https://github.com/sri-thinesh/L1-Demo/pull/8) | | Merged `cc02124`; 5 sub-circuits; 7/7 E2E green |
| 8 | CMOS Transistor X-Ray view | done (owner confirmed) | `layer/8-cmos-xray` | [#9](https://github.com/sri-thinesh/L1-Demo/pull/9) | | Merged `6a5dc85`; `NOT` default, 21/21 states, 9/9 E2E |
| 9 | Full I/O devices, probes, causal cone & diff | done (owner confirmed) | `layer/9-devices-probes` | [#10](https://github.com/sri-thinesh/L1-Demo/pull/10) | | Merged `68d545b`; all 16 devices, 11/11 E2E green |
| 10 | Timing strip (Canvas 2D) & walkthroughs | done (owner confirmed) | `layer/10-timing-walkthroughs` | [#11](https://github.com/sri-thinesh/L1-Demo/pull/11) | | Merged `bc7c0a7`; `WT-01`–`WT-06` MDX, 14/14 E2E green |
| 11 | Minimal Home & Present mode | done (owner confirmed) | `layer/11-home-present` | [#12](https://github.com/sri-thinesh/L1-Demo/pull/12) | | Merged `37f3f16`; Home `/` + `WT-01`–`WT-06`, `?present=1`, `Esc`, 17/17 E2E green |
| 12 | Polish, minimalism & hardening | done (owner confirmed) | `layer/12-polish-hardening` | [#13](https://github.com/sri-thinesh/L1-Demo/pull/13) | | Merged `a80d3f6`; `F12`–`F16` green (22/22 E2E); PR #13 CI pass (`52482873816`); `4×` CPU `autoRun` p95 `16.8 ms` |
| 13 | Release | done (owner confirmed) | `main` | | | Live: https://l1-demo-three.vercel.app · prod smoke E2E `PASS` · tag `v1.0.0` (`main` CI `52792552884` queued) |

## Documentation Set (12 Files in `MD files/`)
`README.md`, `PRD.md`, `TECH_STACK.md`, `CIRCUITS.md`, `DEVICES.md`, `WALKTHROUGHS.md`, `ARCHITECTURE.md`, `DESIGN.md`, `LAYERS.md`, `TESTING.md`, `AGENTS.md`, `STATUS.md` — synced in Step `0.0` (`Breadboard → System`, website-only, QA audit patches applied).

## Completed Gates
- **Layer 6 review gate**: passed (`3edb93c`).
- **Layer 13 release sign-off**: passed — Vercel production smoke E2E verified on https://l1-demo-three.vercel.app and tagged `v1.0.0`.

## Pending Owner Gates
1. **Optional future releases**: Release 1 builds `alu-4bit-datapath` (website only). Decide after `v1.0.0` when to begin Release 1.5 (deep CMOS: 6T/24T/28T, sizing/RC, power, stick diagrams) and Release 2 (`cpu-4bit-harvard`).
