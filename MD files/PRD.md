# L1: Product Requirements (Release 1)

## 1. Purpose
**L1** is an interactive VLSI signal-flow visualizer built to teach digital electronics from first principles — showing **where a signal starts, where it travels next, and what value emerges after processing**.

It functions as a creative, ultra-minimalistic interactive circuit visualizer (website only). Unlike static diagrams, L1 slows propagation down to single integer ticks, zooms from System blocks to logic gates to switch-level CMOS transistors, inspects any wire in five formats, highlights upstream wiring, and swaps compatible input/output devices cleanly.

Its circuit-agnostic architecture lets you swap or replace the active circuit blueprint later without rewriting the engine or UI.

## 2. Audience (Dual)
- **Student / Self-learner**: explores `alu-4bit-datapath`, steps ripple carry tick by tick, zooms inside gates to CMOS transistors, swaps I/O devices to compare representations, follows optional walkthroughs, and saves setups in `localStorage`.
- **Professor**: projects the live circuit in class via Present mode, steps propagation ticks and clock edges live, zooms across all 3 levels, and distributes pre-configured boards by URL.

## 3. Release 1 Scope
- **1 reference circuit blueprint**: `alu-4bit-datapath` (4-bit ALU & Register Datapath) on the pluggable `CircuitDef` schema (`MD files/CIRCUITS.md`).
- **3 abstraction / zoom levels**: System / Block view → Logic Gate Schematic view (5 sub-circuits) → Switch-level CMOS Transistor X-Ray view (`NOT`, `NAND2`, `NOR2`).
- **16 pluggable I/O devices** (`7` input, `9` output) with fixed topology and compatible-only slot swapping (`MD files/DEVICES.md`).
- **5 creative 2D capabilities**:
  1. Animated signal pulses & propagation playback (reset tick, step tick, clock edge, slow-motion `0.25–4 Hz`).
  2. Multi-format wire/node probes (`Binary`, `Hex`, `Unsigned`, `Signed`, `0/1/X`; hover + max `4` pinned).
  3. Seamless `System ↔ Schematic ↔ X-Ray` view switcher.
  4. Collapsible Canvas 2D logic-analyzer timing strip (max `8` channels, rolling `64`-tick buffer).
  5. Static topological upstream causal-cone highlighter + settled what-if diff.
- **6 optional guided walkthroughs** (`WT-01`–`WT-06`, `MD files/WALKTHROUGHS.md`). Zero quizzes or exams in Release 1.
- **Dual-theme ultra-minimalistic UI**: daylight light theme + calm dark bench theme (`MD files/DESIGN.md`).

## 4. Functional Requirements
- **FR-1 Home**: ultra-minimal landing page showing wordmark `L1`, one-line purpose, single active circuit card (`alu-4bit-datapath`), and quiet links to `WT-01`–`WT-06`.
- **FR-2 Workspace**: full-bleed stage (`>= 85%` desktop area), `48 px` `TopBar`, slim bottom `PlaybackPill`, and collapsed-by-default drawers (`Inspector`, `Walkthrough`, `Timing`).
- **FR-3 Pluggable I/O Slots**: one-click slot swap popover displaying only direction- and width-compatible devices; swapping output devices never changes simulated values.
- **FR-4 Multi-Level Zoom**: click System blocks to enter Level 2 Schematics; click `NOT`, `NAND2`, or `NOR2` gates to enter Level 3 CMOS X-Ray; direct `X-Ray` tab defaults to `NOT` with `NOT / NAND2 / NOR2` selector.
- **FR-5 Propagation & Clock Playback**: reset to `t = 0`, step single tick, step rising clock edge, or auto-run at `[0.25, 0.5, 1, 2, 4] Hz`.
- **FR-6 Probes, Causal Cone & Diff**: hover any wire/node to inspect all 5 formats; pin up to `4` probes; click any output pin/device for static upstream causal cone; toggle Diff to highlight settled changes vs previous stimulus.
- **FR-7 Timing Strip**: collapsible Canvas 2D digital logic analyzer tracking up to `8` tapped/pinned nets across `64` ticks.
- **FR-8 Guided Walkthroughs**: 6 optional non-blocking step cards (`<= 5` steps each) that apply deterministic presets, zoom paths, and highlights without locking manual controls.
- **FR-9 Present Mode**: `?present=1` or toggle; base text `>= 20 px`, touch targets `>= 56 px`, canvas `>= 90%` (`>= 60%` width hard floor), secondary chrome hidden, `Esc` exits.
- **FR-10 Share URL**: encodes `v`, `a`, `b`, `op`, `mode`, `clk`, `rst`, optional `regs`, non-default `slots`, `view`, `zoom`, non-default `taps`, and `present=1` (`MD files/ARCHITECTURE.md`).
- **FR-11 Local Persistence**: persists setup, device bindings, pinned probes, timing channels, clock rate, and theme in `localStorage` inside `try/catch`. Zero accounts.
- **FR-12 Responsive**: desktop-first, usable at `375×812`, `768×1024`, and `1280×800` with zero horizontal overflow.
- **FR-13 Accessibility**: keyboard-operable controls with visible focus rings, verified contrast (`>= 4.5:1` text, `>= 3:1` controls/signals), non-color state cues, `prefers-reduced-motion` support, and muted-by-default audio.

## 5. Non-Functional Requirements
- **Strict Minimalism**: every view passes `F16` (`>= 85%` open canvas on desktop, drawers collapsed initially, zero clutter).
- **Exact Correctness**: all 15 golden vectors, 2,048 binary ALU combinations, exhaustive gate & CMOS truth tables, and `1111 + 0001` tick arrival timeline match `MD files/CIRCUITS.md`.
- **Performance**: `< 16.7 ms` p95 frame time and zero long tasks `> 50 ms` under `4×` CPU throttle.
- **Client-side only**: zero runtime network calls after initial page load.
- **Safety**: oscillation guard caps ticks at `MAX_TICKS_PER_STEP = 128` without freezing; buzzer muted by default.

## 6. Out of Scope (Release 1)
Accounts, login, backend, database, quizzes/exams/grading, freeform drag-and-drop gate placement or custom wiring, SPICE analog solving, 3D silicon layer stack, 4-state `'Z'` high-impedance buses, in-app circuit editor, native mobile apps, non-English locales.

## 7. Success Criteria
- A beginner completes `WT-01`–`WT-06` smoothly: sees `ADD 3 + 4` tick by tick, watches `15 + 1` ripple carry across `FA0..FA3`, zooms to CMOS `NOT`/`NAND2`/`NOR2`, swaps output devices, injects `'X'` via `const-rail`, and traces an upstream causal cone.
- A professor opens a shared `?present=1` link and teaches immediately with zero setup.
- All automated checks (`lint`, `typecheck`, `validate:content`, `test`, `e2e`, `build`) and `F1`–`F16` pass completely.

## 8. Confirmed Release 1 Decisions
1. Project name: **L1**.
2. Circuit-agnostic schema + **`alu-4bit-datapath`** starter blueprint.
3. Fixed topology + pluggable compatible I/O slots.
4. Open exploration + 6 guided walkthroughs (no quizzes).
5. Dual audience (Student + Professor) with classroom Present mode & Share URLs.
6. Event-driven 3-state digital logic (`0 | 1 | 'X'`) + discrete ticks + switch-level CMOS X-Ray.
7. Ultra-minimalistic, clean, calm dual-mood visual design (light + dark bench).
8. English only; 100% client-side; `MD files/` as sole doc root.
