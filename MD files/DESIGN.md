# L1: Design Guide

Final Figma variables and minimalist layout frames are exported in **Layer 4** (`Figma MCP`). Every screen, drawer, popover, and diagram in L1 must strictly obey the rules and verified contrast tokens below.

## 1. Core Mandate: Ultra-Minimalistic, Clean, and Calm
> **Across the entire interface — Home, System, Schematic, CMOS X-Ray, Drawers, Popovers, and Present Mode — keep everything extremely clean, calm, and minimalistic. Nothing extra.**

Quantified minimalism rules:
- **Canvas dominance**: at least **`85%`** of the desktop viewport area (`1280×800`) is open canvas + whitespace on initial load.
- **Collapsed by default**: `PinnedProbesDrawer`, `WalkthroughCard`, and `TimingStrip` all initialize closed (`openDrawer: null`).
- **Zero visual noise**: no permanent sidebars, no marketing banners, no decorative badges, no stats strips, no drop-shadow stacking, no redundant borders.
- **Progressive disclosure**: multi-format values (`Bin/Hex/Unsigned/Signed/3-State`), device swap lists, clock rate stops, and flag explanations appear inside calm popovers/tooltips only on hover or click.
- **Label budget**: max `1–3` words per UI control; no sentence-length prose stamped across the canvas.

## 2. Dual-Mood Precision Lab
- **Light theme (daylight & classroom projection)**: warm-paper neutral canvas (`#F8F8F6`), crisp white IC blocks, high-contrast muted slate wires, calm editorial legibility.
- **Dark bench theme (deep learning focus)**: charcoal-slate canvas (`#0E1116`), matte dark chip packages, luminous active signal lines and softly illuminated CMOS channels — never harsh neon overload.
- Theme modes: `'light' | 'dark' | 'system'` via quiet toggle in `TopBar`.

## 3. WCAG-Verified Color Tokens (Measured Ratios)
Every color below was verified programmatically against both `#F8F8F6`/`#FFFFFF` (light) and `#0E1116`/`#161B22` (dark).

### Surfaces & Chrome
| Role | Light | Dark | Notes |
|---|---|---|---|
| `bg` (canvas) | `#F8F8F6` | `#0E1116` | Full-bleed stage background |
| `surface` (blocks/panels) | `#FFFFFF` | `#161B22` | Chips, popovers, drawers |
| `well` (IC/slot recess) | `#F0F0EC` | `#1C222B` | Subtle matte recessed grouping |
| `border-subtle` (hairlines) | `#E2E2DD` | `#2A313C` | Decorative dividers only |
| `border-strong` (controls) | `#888F99` (`3.07:1` vs `bg`) | `#5E6876` (`3.35:1` vs `bg`, `3.06:1` vs `surface`) | Interactive input/button boundaries (WCAG `>= 3:1`) |
| `text-primary` | `#18181B` (`16.66:1`) | `#F1F3F5` (`17.00:1`) | Titles, active readouts |
| `text-muted` | `#5B616A` (`5.87:1`) | `#9AA4B2` (`7.50:1` vs `bg`, `6.86:1` vs `surface`) | Secondary labels, ticks |
| `accent` | `#0072B2` (`4.88:1`) | `#56B4E9` (`8.20:1`) | Focus rings, selected tabs |
| `warning` | `#B45309` (`4.72:1` vs `bg`, `5.02:1` vs `surface`) | `#F59E0B` (`8.81:1` vs `bg`) | Engine warnings, `X` state |
| `error` | `#B91C1C` (`6.08:1` vs `bg`, `6.47:1` vs `surface`) | `#F87171` (`6.84:1` vs `bg`, `6.25:1` vs `surface`) | Invalid state, error boundary |

### Semantic Signal Palette (Okabe-Ito Color-Blind-Safe)
| Signal State | Light (`>= 4.5:1` vs `bg`/`surface`) | Dark (`>= 4.5:1` vs `bg`/`surface`/`well`) | Non-Color Cue |
|---|---|---|---|
| Logic `0` (LOW) | `#6B7280` (`4.55:1` / `4.83:1`) | `#828C99` (`5.55:1` / `5.07:1` / `4.69:1`) | `1.5 px` solid wire, unlit lens, `'0'` glyph |
| Logic `1` (HIGH) | `#0072B2` (`4.88:1` / `5.19:1`) | `#56B4E9` (`8.20:1` / `6.93:1` well) | `2.5 px` stroke, lit lens, pulse bead, `'1'` glyph |
| Logic `X` (UNKNOWN) | `#B45309` (`4.72:1` / `5.02:1`) | `#F59E0B` (`8.81:1` / `7.45:1` well) | Dashed `4 3` stroke, dashed amber ring, `'X'` glyph |
| Active Pulse / Edge | `#00825F` (`4.53:1` / `4.82:1`) | `#2DD4BF` (`10.16:1` / `8.59:1` well) | Traveling rounded bead (`r = 4 px`) |
| What-If Diff Halo | `#A44E7E` (`4.98:1` / `5.29:1`) | `#E879F9` (`7.69:1` / `6.50:1` well) | Outer `4 px` soft halo stroke behind wire |
| Causal Cone Dim | Non-causal dimmed to **`22%`** opacity | Non-causal dimmed to **`22%`** opacity | Causal nets stay `100%` opacity |

> Yellow is prohibited on light backgrounds. Interactive `border-strong` controls sit strictly on `bg` or `surface` (never directly on `well`, where contrast is `2.86:1` light / `2.83:1` dark). Place small text glyphs inside light `well` surfaces (`#F0F0EC`) using `text-primary` (`#18181B`, never `sig-0`/`sig-x`/`sig-pulse` text which measure `4.22–4.40:1` on `well`).

## 4. Exact Geometry, Typography & Z-Index Specs
- **Fonts (`next/font`)**: UI `Inter` (sans fallback); readouts, ticks, pin labels, probes `JetBrains Mono` or system monospace with `font-variant-numeric: tabular-nums`.
- **Spacing & radii**: `4 px` base grid; drawers/cards `12 px` radius; pills/controls `8 px` radius; hairline `1 px` borders.
- **Wire strokes**: 1-bit `0` = `1.5 px`; 1-bit `1` = `2.5 px`; 1-bit `X` = `2 px` dashed (`4 3`); multi-bit bus = `3.5 px` with angled bus-width slash mark (`4`).
- **Chrome dimensions**:
  - `TopBar`: `48 px` height.
  - `Bottom Playback Pill`: `44 px` height (centered, `16 px` above bottom edge).
  - `PinnedProbesDrawer`: `280 px` width on desktop; max `45dvh` bottom sheet on phone.
  - `TimingStrip`: `160 px` height when expanded.
  - `WalkthroughCard`: `300 px` max-width floating bottom-left corner card on desktop; compact sheet on phone.
  - SVG text labels: **never below `12 px`** rendered on desktop.
- **Z-index layers**: canvas SVG `0` → `PulseOverlay` Canvas `10` → floating chrome (`TopBar`, `PlaybackPill`, zoom pill) `20` → drawers (`Inspector`, `TimingStrip`, `WalkthroughCard`) `30` → popovers & `ProbeTooltip` `40` → toast (`"Link copied"` only) `50`.

## 5. Breakpoints & Screens
- **Phone (`< 640 px`)**: compact icon `TopBar`; canvas fills top with pinch/button zoom; drawers open as bottom sheets (`<= 45dvh`).
- **Tablet (`640–1024 px`)**: full canvas with slim floating playback pill.
- **Desktop (`> 1024 px`)**: edge-to-edge full-bleed canvas.

### Home (`/`)
Wordmark **`L1`** + one-sentence subtitle + **one primary circuit card** (`4-bit ALU & Register Datapath`, minimal geometric preview, `Open Circuit` button) + quiet single-column list of **6 guided walkthroughs** (number + title + one-line goal). Zero search, filters, or extra sections.

### Workspace (`/circuits/[id]`)
- **`TopBar`**: Left = `L1` link + `BreadcrumbBar`; Center = `System · Schematic · X-Ray` segmented switcher; Right = quiet icon actions (`Share`, `Reset`, `Present`, `Theme`).
- **Default `X-Ray` tab behavior**: clicking `X-Ray` directly from System view opens **`NOT`** with a quiet inline 3-pill selector (`NOT · NAND2 · NOR2`) and independent input toggle pills.
- **Main Stage**: full-bleed SVG + `PulseOverlay` over a barely visible dot grid (`opacity 0.08` light / `0.10` dark); corner zoom pill (`−`, `100%`, `+`).
- **Bottom Playback Pill**: `Reset` · `Step Tick` · `Play / Pause` · `Clock Edge` · tabular tick readout (`t = 3/12`) · quiet toggle icons for `Diff`, `Timing`, `Probes`, `Guide`.

### Present Mode (Professor)
Triggered by `Present` button or `?present=1`.
- Base font **`>= 20 px`**; SVG labels scaled **`>= 18 px`**; all touch targets **`>= 56 px`**.
- Canvas occupies **`>= 90%`** of viewport area (strict floor `>= 60%` width on every breakpoint).
- Home link, `Share`, `Theme`, `WalkthroughCard`, `PinnedProbesDrawer`, and `TimingStrip` hidden; only minimal view switch + step/clock pill + subtle corner `Exit` button remain (`Esc` exits).

## 6. Motion & Reduced Motion
- Chrome transitions: `150 ms ease-out` (no spring bounce).
- Signal feedback: instant discrete state update on tick step; smooth pulse bead during animated playback (`0.25 Hz`–`4 Hz`).
- **`prefers-reduced-motion: reduce`**: disables traveling pulse beads, glow fade loops, buzzer ring expansion, and zoom easing. Static state colors, dashes, halos, and glyphs still update immediately.

## 7. Accessibility & Copy Rules
- Minimum touch target: **`44 × 44 px`** (`56 × 56 px` in Present mode).
- Visible focus ring (`2 px solid accent`, `2 px` offset) on every keyboard-operable control.
- `aria-live="polite"` on `tick-readout` and major state notices; concise descriptive `aria-label` on every interactive slot, switch, and gate node.
- Copy: plain English, active voice, real glyphs (`→`, `−`, `×`, `↑`, `↓`, `—`), KaTeX reserved strictly for optional walkthrough equations. Toasts used **only** for `"Link copied"`.

## 8. Figma Scope (Layer 4 Only)
Create light + dark variable collections and these minimalist frames only:
1. Home (desktop `1280×800` & phone `375×812`, light & dark)
2. Workspace default (all drawers collapsed) & one drawer open (desktop & phone, light & dark)
3. Present mode (desktop, light & dark)
4. Component sheet: `TopBar`, `PlaybackPill`, `SlotSwapPopover`, `ProbeTooltip`, `PinnedProbeCard`, `WalkthroughCard`, core device swatches.

Circuit SVGs (`SystemView`, `SchematicView`, `CmosXrayView`) are authored directly in code, not drawn in Figma. `SystemView` renders matte monochrome IC blocks with pin-1 corner dots, neat orthogonal color-coded wires, and a subtle dot grid — **zero breadboard holes, zero red/blue power stripes, zero center ravine**.
