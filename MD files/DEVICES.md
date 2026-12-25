# L1: I/O Device Catalog & Slot Rules

L1 uses a **fixed circuit topology with pluggable I/O slots**. Learners choose which compatible input or output device plugs into each slot using clean pluggable virtual modules — including multi-format readouts and timing taps.

Every device is defined in `src/content/devices.ts` and validated by `scripts/validate-content.ts`.

---

## 1. Compatibility & Behavioral Rules
1. A slot accepts a device **if and only if**: `device.direction === slot.direction`, `slot.width >= device.minWidth`, `slot.width <= device.maxWidth`, and `slot.allowedDevices.includes(device.id)`.
2. Incompatible devices **never appear** inside a slot's swap popover.
3. Swapping an **output device** never alters any simulated net value or tick count.
4. Swapping an **input device** preserves the slot's current `BitVector` (except when switching away from `const-rail` holding `'X'` to a binary-only device such as `toggle-bank` or `dip-bank-4`: any `'X'` bit deterministically normalizes to `0` and dispatches a stimulus update).
5. Device bindings persist in `localStorage` and are emitted in the Share URL only for non-default slots (`slots=slotId:deviceId,...`).
6. Swapping opens from a single calm click on the slot header (`data-testid="slot-<slotId>-swap"`). Zero permanent per-slot toolbars.

---

## 2. Input Devices (7)

| Device ID | Display Name | Width (`min..max`) | Exact Behavior |
|---|---|---|---|
| `toggle-switch` | Toggle Switch | `1..1` | Click, `Space`, or `Enter` toggles `0 ↔ 1`. |
| `toggle-bank` | Toggle Switch Bank | `2..8` | Row of individual bit switches (`MSB` left, `LSB` right). Arrow keys move between bits; `Space`/`Enter` flips focused bit. |
| `push-button` | Push Button | `1..1` | Single click emits one clean debounced pulse: on `in-rst`, pulses `0 → 1`, settles registers to `0000`, then automatically releases `1 → 0`; on `in-clk`, emits one full `0 → 1 → 0` clock cycle. |
| `dip-bank-4` | 4-bit switch bank | `4..4` | Compact 4-switch module (`b3..b0`). Canonical ID retained for schema/URL stability; hover shows Hex/Unsigned/Signed. |
| `hex-keypad` | Hex Keypad (`0–F`) | `4..4` | Click opens a clean 4×4 grid (`0..F`). Selecting a key immediately writes all 4 bits (`MSB..LSB`) as a single atomic stimulus update. |
| `clock-gen` | Clock Generator | `1..1` | Three crisp actions: **Step Edge** (rising `0 → 1`, then releases `1 → 0` ready for next edge), **Run/Pause** at discrete rate stops **`[0.25, 0.5, 1, 2, 4] Hz`** (default `1 Hz`), and **Half-Edge** toggle inside popover. |
| `const-rail` | Constant Rail (`0`/`1`/`X`) | `1..8` | Per-bit 3-state selector cycling `0 → 1 → X → 0`. Only input device able to inject `'X'` directly to teach unknown propagation. |

---

## 3. Output Devices (9)

| Device ID | Display Name | Width (`min..max`) | Exact Visual & Behavior |
|---|---|---|---|
| `led-discrete` | Single LED | `1..1` | Round lens: dim slate (`0`), lit role hue (`1`), dashed amber ring + `X` glyph (`X`). |
| `led-bank` | Discrete LED Bank | `2..8` | Row of bit LEDs labeled `b(n-1)..b0`. Clicking bit `i` toggles the upstream **causal cone** for that exact net bit. |
| `led-bar` | LED Bar Graph | `2..8` | Compact segmented vertical/horizontal bar (1 segment per bit). Click highlights causal cone for the whole bus. |
| `seven-seg-hex` | 7-Segment Hex Display | `4..4` | Authentic 7-segment display rendered using the exact bitmask table in Section 4. Hover shows Unsigned + Signed decimal. |
| `value-readout` | Multi-Format Readout | `1..8` | Minimal numeric tile. Click cycles display format in exact order: **`Hex → Unsigned → Signed → Binary → 3-State`**. Hover shows all 5 formats simultaneously. Shows `'X'` for Hex/Unsigned/Signed when any bit is `'X'`. |
| `flag-lamps` | Status Flag Lamps | `4..4` | Four labeled pills strictly ordered left-to-right **`Z`, `C`, `N`, `V`** (`net[3]=Z, net[2]=C, net[1]=N, net[0]=V`). Hover explains why each flag is active or inactive for the current `OP`. |
| `logic-probe-pill` | Logic Probe Pill | `1..1` | Compact pill displaying glyph `0`, `1`, or `X` plus last-transition arrow: `↑` (`0→1`), `↓` (`1→0`), `~` (involving `X`), `—` (unchanged). |
| `buzzer-ind` | Visual Buzzer Indicator | `1..1` | Quiet expanding concentric pulse ring when net = `1`. **Audio is strictly muted by default** (`muted: true` in store); opt-in Web Audio chime (`440 Hz` sine, `80 ms` soft envelope, peak gain `0.08`, `AudioContext` instantiated only inside explicit click handler) fires only when unmuted via `data-testid="buzzer-mute-toggle-<slotId>"`. |
| `timing-tap` | Logic Analyzer Tap | `1..8` | Compact pin badge that adds/removes its `netId` in the bottom `TimingStrip` channel list (respecting the `8`-channel max). |

---

## 4. Exact 7-Segment Hex Bitmask Table (`seven-seg-hex`)

Segments use standard clockwise labeling: **`a`** (top), **`b`** (top-right), **`c`** (bottom-right), **`d`** (bottom), **`e`** (bottom-left), **`f`** (top-left), **`g`** (center).

| Hex | 4-bit (MSB→LSB) | Lit segments | Display glyph |
|---|---|---|---|
| `0` | `0000` | `a, b, c, d, e, f` | `0` |
| `1` | `0001` | `b, c` | `1` |
| `2` | `0010` | `a, b, d, e, g` | `2` |
| `3` | `0011` | `a, b, c, d, g` | `3` |
| `4` | `0100` | `b, c, f, g` | `4` |
| `5` | `0101` | `a, c, d, f, g` | `5` |
| `6` | `0110` | `a, c, d, e, f, g` | `6` |
| `7` | `0111` | `a, b, c` | `7` |
| `8` | `1000` | `a, b, c, d, e, f, g` | `8` |
| `9` | `1001` | `a, b, c, d, f, g` | `9` |
| `A` | `1010` | `a, b, c, e, f, g` | `A` |
| `B` | `1011` | `c, d, e, f, g` | `b` |
| `C` | `1100` | `a, d, e, f` | `C` |
| `D` | `1101` | `b, c, d, e, g` | `d` |
| `E` | `1110` | `a, d, e, f, g` | `E` |
| `F` | `1111` | `a, e, f, g` | `F` |
| `X` | any bit `'X'` | `g` only + dashed amber border ring | `—` |

Lowercase `b` and `d` intentionally prevent visual confusion with `8` and `0`.

---

## 5. Universal Wire Probes, Causal Cone & What-If Diff
- **Hover Probe (`ProbeTooltip`)**: hovering any wire, bus, or gate pin opens a compact pill displaying `netId`, `Binary`, `Hex`, `Unsigned`, `Signed`, `3-State`, and last changed tick.
- **Pinned Probes (`PinnedProbesDrawer`)**: clicking a wire/node pins it; hard cap **`4` pinned probes** (pinning a 5th shows a subtle inline notice or replaces nothing until user unpins one).
- **Causal Cone (exact algorithm)**: **static topological backward BFS** from the clicked output net/bit (or `output-<slotId>`). Highlights every net and node structurally connected upstream of that target at `100%` opacity and calmly dims unrelated wires/nodes to `22%` opacity. Answers: *"what blocks and wires are connected to feed this output?"*
- **What-If Diff**: compares current settled snapshot against `prevSettledSnapshot` (captured immediately before the last user stimulus/clock change). Highlights every net whose settled `BitVector` changed. Answers: *"what actually changed from that last flip?"*
- **Timing Strip Channel Cap**: hard cap **`8` channels**; default channels on `alu-4bit-datapath`: `CLK`, `A_BUS`, `B_BUS`, `ALU_OUT`, `RES_REG`, `FLAG_C`. Rolling buffer retains the latest **`64` ticks/edges**.

---

## 6. Accessibility & Audio Invariants
- Buzzer audio is **off by default** and never plays without explicit opt-in gesture.
- Every device state provides a non-color cue (shape, glyph `0`/`1`/`X`, dash ring, luminance change).
- All interactive devices are keyboard-reachable (`Tab`, `Space`, `Enter`, arrow keys for banks/keypad) with visible focus rings and descriptive `aria-label` strings including net name and current value.
