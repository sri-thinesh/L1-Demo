# L1: Circuits & Reference Blueprint

L1 is **circuit-agnostic**. Every circuit is a typed, Zod-validated graph (`CircuitDef`) connecting functional nodes, nets (wires and buses), pluggable I/O slots, and zoomable sub-views. Swapping or replacing the active circuit blueprint later requires adding a new `CircuitDef` — zero engine or UI rewrites.

Release 1 ships **one complete reference blueprint**: `alu-4bit-datapath` (4-bit ALU & Register Datapath). Three swappable candidate circuits are catalogued in Section 7.

---

## 1. Bit-Ordering & Representation Conventions (Global)

Every engine module, circuit definition, URL param, UI readout, and test obeys these exact rules:
1. **`Bit` domain**: `0 | 1 | 'X'`.
2. **`BitVector` indexing**: `index 0` is the **LSB**; `index length - 1` is the **MSB**.
3. **Display / URL / Doc strings**: written **MSB-first** (left = MSB, right = LSB). Example: `'1X10'` maps to `vec[3] = 1, vec[2] = 'X', vec[1] = 1, vec[0] = 0`.
4. **Signed integers**: 4-bit two's complement range **`-8..+7`** (`0000 = 0`, `0111 = +7`, `1000 = -8`, `1111 = -1`). Unsigned range: **`0..15`**.
5. **Partial unknown rule for integer formatting**: `toUnsignedInt` and `toSignedInt` return `null` whenever any bit is `'X'`; `toHexString` returns `'X'` whenever any bit is `'X'`; `toBinaryString` and `toThreeStateString` always emit exact per-bit characters (`'0'`, `'1'`, `'X'`).

---

## 2. Pluggable Circuit Schema Contract (`CircuitDef`)

Every registered circuit defines:
- **Metadata**: `id`, `name`, `tagline`, `level` (`'starter' | 'intermediate' | 'advanced'`), `bitWidth`, `learningGoals`.
- **Nets**: `id`, `label`, `width` (`1..8`), `initialState` (`BitVector` of exact length `width`), `role` (`'input' | 'internal' | 'control' | 'clock' | 'reset' | 'flag' | 'output'`).
- **Nodes**: `id`, `kind` (`'block' | 'gate' | 'register' | 'mux' | 'io-slot'`), `label`, `delayTicks` (integer `>= 0`: `0` for bypass/decode/wire nodes `sub-ctrl`, `flag-aliases`, `sub-xor-0..3`, `lu-shl-wire`, `lu-shr-wire`; `>= 1` for sequential/combinational stages), `inputs` (net IDs), `outputs` (net IDs), optional `causalInputs` (structural-only upstream edges walked by `computeCausalCone` without affecting scheduling), optional `subCircuitId` (Level 2 zoom target), optional `cmosGateType` (`'NOT' | 'NAND2' | 'NOR2'`, Level 3 zoom target). Engine bundles add `bitDependencies` for bit-precise causal-cone BFS (`flag-aliases`, `reg-flag`, etc.).
- **Slots**: `id`, `direction` (`'input' | 'output'`), `width`, `netId`, `defaultDevice`, `allowedDevices` (IDs from `MD files/DEVICES.md` whose `direction` matches and `minWidth <= width <= maxWidth`).
- **Sub-circuits**: decomposed Level 2 graphs sharing the exact same net/node contract, using `name` (display title) alongside `id`, `nets`, `nodes`, and `layout`.
- **Layouts**: explicit coordinates for `system` (Level 1: `1200×680`, zero breadboard visuals) and `schematic` (Level 2: `1200×660`) views, plus `registerIds` and `defaultTimingChannels` (`<= 8`).
- **Presets**: ordered `PresetDef[]` array (`{ id, label, inputs }`).

---

## 3. Release 1 Reference Blueprint: `alu-4bit-datapath`

**Circuit ID**: `alu-4bit-datapath`
**Default power-on state**: `A = '0011'` (3), `B = '0100'` (4), `OP = '000'` (`ADD`), `REG_MODE = '0'` (Bypass), `CLK = '0'`, `RST = '0'`, registers `A_REG = B_REG = RES_REG = FLAG_REG = 'XXXX'`.

### Top-level signal flow (left to right)

```text
Inputs (Pluggable Slots)             Datapath Core (Blocks)                         Outputs (Pluggable Slots)
────────────────────────             ──────────────────────                         ─────────────────────────
in-a    A[3:0]    ──► [ Reg A / Bypass Mux ] ─ A_BUS[3:0] ─┐                        ┌──► out-res       RES_REG[3:0]
in-b    B[3:0]    ──► [ Reg B / Bypass Mux ] ─ B_BUS[3:0] ─┼─► [ 4-bit ALU ] ─┬─► [ Output Reg ] ─┼──► out-res-bits RES_REG[3:0]
in-op   OP[2:0]   ─────────────────────────────────────────┘   (adder/logic/  │     (RES_REG)     └──► out-raw      ALU_OUT[3:0]
in-mode REG_MODE  ──► (Bypass=0 / Reg=1)                        shift/mux)    │
in-clk  CLK       ──► (Rising edge latches A_REG, B_REG,                      ▼                        out-flags    FLAGS[3:0]
                       RES_REG, FLAG_REG)                              [ Flag Unit ] ─► [ Flag Reg ] ─► out-carry   FLAG_C
in-rst  RST       ──► (Async active-HIGH reset clears all regs to 0)                      (FLAG_REG)   out-zero    FLAG_Z
                                                                       A_BUS[3:0] ───────────────────► out-a-mon
                                                                       B_BUS[3:0] ───────────────────► out-b-mon
```

### Canonical net dictionary (exact IDs, widths, roles)

| Net ID | Width | Role | Meaning |
|---|---|---|---|
| `A` | 4 | `input` | Raw operand A from `in-a` |
| `B` | 4 | `input` | Raw operand B from `in-b` |
| `OP` | 3 | `control` | ALU opcode from `in-op` |
| `REG_MODE` | 1 | `control` | `0` = bypass `A/B` straight to `A_BUS/B_BUS`; `1` = source `A_BUS/B_BUS` from `A_REG/B_REG` |
| `CLK` | 1 | `clock` | Rising edge (`0 -> 1`) triggers synchronous register capture |
| `RST` | 1 | `reset` | Active-HIGH asynchronous reset (`1` clears all 4 registers to `0000`, dominating `CLK`) |
| `A_REG` | 4 | `internal` | Input register A (power-on `'XXXX'`) |
| `B_REG` | 4 | `internal` | Input register B (power-on `'XXXX'`) |
| `A_BUS` | 4 | `internal` | Active operand A fed into ALU (`REG_MODE ? A_REG : A`) |
| `B_BUS` | 4 | `internal` | Active operand B fed into ALU (`REG_MODE ? B_REG : B`) |
| `C0..C4` | 1 each | `internal` | Ripple-carry chain inside `adder-4bit` (`C0 = 1` for `SUB`, `0` for `ADD`) |
| `ADD_SUM` | 4 | `internal` | 4-bit adder/subtractor sum output |
| `ALU_OUT` | 4 | `output` | Unregistered combinational ALU output (`Raw ALU`) |
| `FLAG_Z_RAW` | 1 | `internal` | Combinational Zero flag (`Z`) |
| `FLAG_C_RAW` | 1 | `internal` | Combinational Carry flag (`C`) |
| `FLAG_N_RAW` | 1 | `internal` | Combinational Negative flag (`N`) |
| `FLAG_V_RAW` | 1 | `internal` | Combinational Signed Overflow flag (`V`) |
| `RES_REG` | 4 | `output` | Registered ALU result (power-on `'XXXX'`) |
| `FLAG_REG` | 4 | `flag` | Registered flags (`FLAG_REG[3]=Z`, `[2]=C`, `[1]=N`, `[0]=V`; power-on `'XXXX'`) |
| `FLAGS` | 4 | `flag` | Alias of `FLAG_REG` exposed to `out-flags` (`[3]=Z, [2]=C, [1]=N, [0]=V`) |
| `FLAG_C` | 1 | `flag` | Equals `FLAG_REG[2]` (registered Carry lamp) |
| `FLAG_Z` | 1 | `flag` | Equals `FLAG_REG[3]` (registered Zero lamp) |

> **Flag ordering lock**: Display strings list `[Z, C, N, V]` left-to-right. `BitVector` indices are **strictly**: `[3] = Z`, `[2] = C`, `[1] = N`, `[0] = V`.

### Pluggable I/O slots (validated against `MD files/DEVICES.md`)

| Slot ID | Direction | Width | Net ID | Default device | Allowed devices |
|---|---|---|---|---|---|
| `in-a` | `input` | 4 | `A` | `dip-bank-4` | `toggle-bank`, `dip-bank-4`, `hex-keypad`, `const-rail` |
| `in-b` | `input` | 4 | `B` | `dip-bank-4` | `toggle-bank`, `dip-bank-4`, `hex-keypad`, `const-rail` |
| `in-op` | `input` | 3 | `OP` | `toggle-bank` | `toggle-bank`, `const-rail` |
| `in-clk` | `input` | 1 | `CLK` | `clock-gen` | `clock-gen`, `push-button`, `toggle-switch` |
| `in-rst` | `input` | 1 | `RST` | `push-button` | `push-button`, `toggle-switch`, `const-rail` |
| `in-mode` | `input` | 1 | `REG_MODE` | `toggle-switch` | `toggle-switch`, `const-rail` |
| `out-res` | `output` | 4 | `RES_REG` | `seven-seg-hex` | `led-bank`, `led-bar`, `seven-seg-hex`, `value-readout`, `timing-tap` |
| `out-res-bits` | `output` | 4 | `RES_REG` | `led-bank` | `led-bank`, `led-bar`, `seven-seg-hex`, `value-readout`, `timing-tap` |
| `out-raw` | `output` | 4 | `ALU_OUT` | `value-readout` | `led-bank`, `led-bar`, `seven-seg-hex`, `value-readout`, `timing-tap` |
| `out-flags` | `output` | 4 | `FLAGS` | `flag-lamps` | `flag-lamps`, `led-bank`, `value-readout`, `timing-tap` |
| `out-carry` | `output` | 1 | `FLAG_C` | `led-discrete` | `led-discrete`, `buzzer-ind`, `logic-probe-pill`, `timing-tap` |
| `out-zero` | `output` | 1 | `FLAG_Z` | `led-discrete` | `led-discrete`, `buzzer-ind`, `logic-probe-pill`, `timing-tap` |
| `out-a-mon` | `output` | 4 | `A_BUS` | `led-bar` | `led-bank`, `led-bar`, `seven-seg-hex`, `value-readout`, `timing-tap` |
| `out-b-mon` | `output` | 4 | `B_BUS` | `led-bar` | `led-bank`, `led-bar`, `seven-seg-hex`, `value-readout`, `timing-tap` |

`out-res` and `out-res-bits` tap the same `RES_REG` net so learners see the identical processed value simultaneously as a hex digit and as four bit LEDs.

### ALU operation table (`OP[2:0]`, exact gate-level equations)

| `OP` (MSB→LSB) | Name | `ALU_OUT` expression | `FLAG_C_RAW` | `FLAG_V_RAW` |
|---|---|---|---|---|
| `000` | `ADD` | `adder-4bit(A_BUS, B_BUS, C0=0)` | `C4` (unsigned carry out) | `XOR2(C3, C4)` |
| `001` | `SUB` | `adder-4bit(A_BUS, ~B_BUS, C0=1)` | `C4` (`1` = no borrow, `A >= B` unsigned) | `XOR2(C3, C4)` |
| `010` | `AND` | `A_BUS[i] & B_BUS[i]` (`i = 0..3`) | `0` | `0` |
| `011` | `OR` | `A_BUS[i] \| B_BUS[i]` (`i = 0..3`) | `0` | `0` |
| `100` | `XOR` | `A_BUS[i] ^ B_BUS[i]` (`i = 0..3`) | `0` | `0` |
| `101` | `NOT` | `~A_BUS[i]` (`B_BUS` ignored) | `0` | `0` |
| `110` | `SHL` | `[A_BUS[2], A_BUS[1], A_BUS[0], 0]` (LSB filled with `0`) | `A_BUS[3]` | `0` |
| `111` | `SHR` | `[0, A_BUS[3], A_BUS[2], A_BUS[1]]` (MSB filled with `0`) | `A_BUS[0]` | `0` |

**Flag unit exact Boolean equations**:
- `FLAG_Z_RAW = AND2(NOR2(ALU_OUT[0], ALU_OUT[1]), NOR2(ALU_OUT[2], ALU_OUT[3]))` (yields `1` if all bits `0`, `0` if any bit `1`, `'X'` if no bit `1` and at least one bit `'X'`).
- `FLAG_N_RAW = ALU_OUT[3]`.
- `FLAG_C_RAW`: table above.
- `FLAG_V_RAW`: table above (`XOR2(C3, C4)` for `ADD`/`SUB`, `0` otherwise).
- **Unknown `OP` (`OP` contains `'X'`)**: `ALU_OUT = 'XXXX'`, `FLAG_Z_RAW = 'X'`, `FLAG_C_RAW = 'X'`, `FLAG_N_RAW = 'X'`, `FLAG_V_RAW = 'X'`.

### Register, clock, and reset contract
1. **`REG_MODE = '0'` (Bypass)**: `A_BUS = A` and `B_BUS = B` with `0` delay ticks (combinational wire pass-through). Input changes propagate immediately into the ALU without needing a clock edge.
2. **`REG_MODE = '1'` (Registered Input)**: `A_BUS = A_REG` and `B_BUS = B_REG`. On a rising `CLK` edge (`0 -> 1`) while `RST = '0'`, all four registers sample simultaneously (**synchronous pipeline**): `A_REG <= A`, `B_REG <= B`, `RES_REG <= ALU_OUT(pre-edge)`, `FLAG_REG <= [FLAG_Z_RAW, FLAG_C_RAW, FLAG_N_RAW, FLAG_V_RAW](pre-edge)`. Output updates occur `1` tick after the rising edge.
3. **Falling `CLK` edge (`1 -> 0`)**: registers hold their values unchanged.
4. **Async Reset (`RST = '1'`)**: **dominates `CLK`** regardless of `CLK` state. Sets `A_REG = B_REG = RES_REG = FLAG_REG = '0000'` after `1` tick.
5. **Initial state**: un-reset registers start at `'XXXX'` so learners see why real chips require a reset pulse before reading registered outputs.

---

## 4. Exact 3-State Gate Truth Tables & Block Equations

### Primitive 3-state gates (`src/engine/gates/primitives.ts`)

| Gate | Exact rule | Complete `'X'` behavior |
|---|---|---|
| `NOT(a)` | `0→1`, `1→0`, `X→X` | No controlling value |
| `AND2(a, b)` | `1` iff both `1`; `0` if either `0`; else `X` | `0 & X = 0`, `X & 0 = 0`, `1 & X = X`, `X & X = X` |
| `OR2(a, b)` | `0` iff both `0`; `1` if either `1`; else `X` | `1 \| X = 1`, `X \| 1 = 1`, `0 \| X = X`, `X \| X = X` |
| `NAND2(a, b)` | `NOT(AND2(a, b))` | `0 NAND X = 1`, `X NAND 0 = 1`, `1 NAND X = X` |
| `NOR2(a, b)` | `NOT(OR2(a, b))` | `1 NOR X = 0`, `X NOR 1 = 0`, `0 NOR X = X` |
| `XOR2(a, b)` | `0` if `a === b` (both binary); `1` if `a !== b` (both binary); else `X` | Any `'X'` input yields `'X'` (no controlling value) |

### Composite gate decompositions (Level 2 → Level 3 zoomable)
- `AND2(a, b)` = `NOT(NAND2(a, b))`
- `OR2(a, b)` = `NOT(NOR2(a, b))`
- `XOR2(a, b)` = `NAND2(NAND2(a, n1), NAND2(b, n1))` where `n1 = NAND2(a, b)` (exact 4-`NAND2` universal-gate XOR; verified identical to Kleene 3-state `XOR2` on all 9 input pairs)
- `FullAdder(a, b, cin)`:
  - `p = XOR2(a, b)`
  - `sum = XOR2(p, cin)`
  - `cout = OR2(AND2(a, b), AND2(cin, p))`
  - Key 3-state check: `FA(1, 1, 'X') → sum='X', cout=1` (carry-generate masks `X`); `FA(0, 0, 'X') → sum='X', cout=0` (carry-kill masks `X`); `FA(1, 0, 'X') → sum='X', cout='X'`.

---

## 5. Multi-Level Zoom Hierarchy & Complete CMOS X-Ray Truth Tables

### Level 2 sub-circuits inside `alu-4bit-datapath`
1. **`adder-4bit`**: `FA0..FA3` ripple-carry chain with `SUB_EN` input (`B_eff[i] = XOR2(B[i], SUB_EN)`, `C0 = SUB_EN`).
2. **`logic-unit-4bit`**: parallel bit slices for `AND`, `OR`, `XOR`, `NOT` built from `NOT`, `NAND2`, `NOR2`.
3. **`mux-8to1`**: tree of 2:1 muxes built from `NOT` + `NAND2` selected by `OP[2:0]`.
4. **`flag-unit`**: `Z` (`NOR2` + `AND2`), `C` (muxed from `C4` / shift bit / `0`), `N` (`ALU_OUT[3]`), `V` (`XOR2(C3, C4)` for `ADD`/`SUB`, `0` otherwise).
5. **`reg-4bit`**: four edge-triggered D flip-flops sharing `CLK` and active-HIGH async `RST`.

### Level 3 switch-level CMOS X-Ray evaluator (`src/engine/gates/cmos-xray.ts`)

Transistor rules:
- **pMOS**: gate `0` → `'conducting'`; gate `1` → `'cutoff'`; gate `'X'` → `'unknown'`.
- **nMOS**: gate `1` → `'conducting'`; gate `0` → `'cutoff'`; gate `'X'` → `'unknown'`.
- Rail path status type: **`'on' | 'off' | 'unknown'`** (never ambiguous booleans).
- Output resolver:
  - `pullup === 'on' && pulldown === 'off'` → `output = 1`
  - `pullup === 'off' && pulldown === 'on'` → `output = 0`
  - otherwise → `output = 'X'`
- Flags: `contention = (pullup === 'on' && pulldown === 'on')`, `floating = (pullup === 'off' && pulldown === 'off')` (both are always `false` for static complementary `NOT`, `NAND2`, `NOR2`).

#### Complete `NOT` table (1 pMOS pull-up `pA`, 1 nMOS pull-down `nA`)
| `A` | `pA` | `nA` | `pullup` | `pulldown` | `Y` |
|---|---|---|---|---|---|
| `0` | `conducting` | `cutoff` | `on` | `off` | `1` |
| `1` | `cutoff` | `conducting` | `off` | `on` | `0` |
| `X` | `unknown` | `unknown` | `unknown` | `unknown` | `X` |

#### Complete `NAND2` table (pMOS `pA || pB` parallel top, nMOS `nA -- nB` series bottom)
| `A` | `B` | `pA` | `pB` | `nA` | `nB` | `pullup` | `pulldown` | `Y` |
|---|---|---|---|---|---|---|---|---|
| `0` | `0` | `conducting` | `conducting` | `cutoff` | `cutoff` | `on` | `off` | `1` |
| `0` | `1` | `conducting` | `cutoff` | `cutoff` | `conducting` | `on` | `off` | `1` |
| `0` | `X` | `conducting` | `unknown` | `cutoff` | `unknown` | `on` | `off` | `1` |
| `1` | `0` | `cutoff` | `conducting` | `conducting` | `cutoff` | `on` | `off` | `1` |
| `1` | `1` | `cutoff` | `cutoff` | `conducting` | `conducting` | `off` | `on` | `0` |
| `1` | `X` | `cutoff` | `unknown` | `conducting` | `unknown` | `unknown` | `unknown` | `X` |
| `X` | `0` | `unknown` | `conducting` | `unknown` | `cutoff` | `on` | `off` | `1` |
| `X` | `1` | `unknown` | `cutoff` | `unknown` | `conducting` | `unknown` | `unknown` | `X` |
| `X` | `X` | `unknown` | `unknown` | `unknown` | `unknown` | `unknown` | `unknown` | `X` |

#### Complete `NOR2` table (pMOS `pA -- pB` series top, nMOS `nA || nB` parallel bottom)
| `A` | `B` | `pA` | `pB` | `nA` | `nB` | `pullup` | `pulldown` | `Y` |
|---|---|---|---|---|---|---|---|---|
| `0` | `0` | `conducting` | `conducting` | `cutoff` | `cutoff` | `on` | `off` | `1` |
| `0` | `1` | `conducting` | `cutoff` | `cutoff` | `conducting` | `off` | `on` | `0` |
| `0` | `X` | `conducting` | `unknown` | `cutoff` | `unknown` | `unknown` | `unknown` | `X` |
| `1` | `0` | `cutoff` | `conducting` | `conducting` | `cutoff` | `off` | `on` | `0` |
| `1` | `1` | `cutoff` | `cutoff` | `conducting` | `conducting` | `off` | `on` | `0` |
| `1` | `X` | `cutoff` | `unknown` | `conducting` | `unknown` | `off` | `on` | `0` |
| `X` | `0` | `unknown` | `conducting` | `unknown` | `cutoff` | `unknown` | `unknown` | `X` |
| `X` | `1` | `unknown` | `cutoff` | `unknown` | `conducting` | `off` | `on` | `0` |
| `X` | `X` | `unknown` | `unknown` | `unknown` | `unknown` | `unknown` | `unknown` | `X` |

---

## 6. Canonical Propagation Timing & Golden Vectors

### Top-level canonical stage delays (integer ticks)
- `A`/`B` bypass mux (`REG_MODE = 0`): **0 ticks**
- Input/output/flag register latch (on rising `CLK` or async `RST = 1`): **1 tick**
- Each Full Adder stage (`FA0..FA3`): **2 ticks** (`FA0 → FA1 → FA2 → FA3` = **8 ticks** worst case)
- `sub-xor-0..3` inside `adder-4bit` (`delayTicks: 0`, parity with top-level `sub-ctrl`)
- Top-level `adder-4bit` bus output node (`delayTicks: 8` with `causalInputs: ['S0'..'S3','C1'..'C4']` so `ADD_SUM` always settles at `t = 8`)
- `logic-unit-4bit` / shifter slice: **2 ticks** (note `lu-shl-wire`/`lu-shr-wire` inside sub-circuit are `0`-tick wire maps)
- `mux-8to1`: **2 ticks**
- `flag-unit`: **2 ticks**

### Exact tick arrival timeline for `1111 + 0001` (`OP = 000`, `REG_MODE = 0`, `CLK = 0`, `RST = 0`)
| Tick `t` | Event settling at tick `t` | Key net values |
|---|---|---|
| `0` | Stimulus applied | `A_BUS=1111`, `B_BUS=0001`, `OP=000`, `C0=0` (downstream nets still hold pre-change values) |
| `2` | `FA0` settles | `S0=0`, `C1=1` |
| `4` | `FA1` settles | `S1=0`, `C2=1` |
| `6` | `FA2` settles | `S2=0`, `C3=1` |
| `8` | `FA3` settles | `S3=0`, `C4=1`, `ADD_SUM=0000` |
| `10` | `mux-8to1` settles | `ALU_OUT=0000`, `FLAG_C_RAW=1`, `FLAG_V_RAW=0` |
| `12` | `flag-unit` settles | `FLAG_Z_RAW=1`, `FLAG_N_RAW=0` (combinational wave complete; `RES_REG` waits for rising `CLK` edge) |

On the subsequent rising `CLK` edge (`0 -> 1`), `RES_REG` latches `0000` and `FLAG_REG` (`FLAGS`) latches `1100` (`Z=1, C=1, N=0, V=0`) at `t = 1`.

### 15 Golden settled vectors (`alu-4bit-datapath` combinational ALU + raw flags)

| # | Case | `A_BUS` | `B_BUS` | `OP` | `ALU_OUT` | `Z` | `C` | `N` | `V` |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Simple add | `0011` (3) | `0100` (4) | `000` (`ADD`) | `0111` (7) | `0` | `0` | `0` | `0` |
| 2 | Ripple carry max | `1111` (15) | `0001` (1) | `000` (`ADD`) | `0000` (0) | `1` | `1` | `0` | `0` |
| 3 | Signed overflow (+) | `0111` (+7) | `0001` (+1) | `000` (`ADD`) | `1000` (−8) | `0` | `0` | `1` | `1` |
| 4 | Subtract positive | `0111` (7) | `0011` (3) | `001` (`SUB`) | `0100` (4) | `0` | `1` | `0` | `0` |
| 5 | Subtract signed ovf | `1001` (−7) | `0100` (+4) | `001` (`SUB`) | `0101` (+5) | `0` | `1` | `0` | `1` |
| 6 | Subtract borrow | `0011` (3) | `0101` (5) | `001` (`SUB`) | `1110` (14 / −2) | `0` | `0` | `1` | `0` |
| 7 | Subtract equal | `0110` (6) | `0110` (6) | `001` (`SUB`) | `0000` (0) | `1` | `1` | `0` | `0` |
| 8 | Bitwise AND | `1100` | `1010` | `010` (`AND`) | `1000` | `0` | `0` | `1` | `0` |
| 9 | Bitwise OR | `1100` | `1010` | `011` (`OR`) | `1110` | `0` | `0` | `1` | `0` |
| 10 | Bitwise XOR | `1100` | `1010` | `100` (`XOR`) | `0110` | `0` | `0` | `0` | `0` |
| 11 | Bitwise NOT | `1010` | `0000` | `101` (`NOT`) | `0101` | `0` | `0` | `0` | `0` |
| 12 | Shift Left | `1011` | `0000` | `110` (`SHL`) | `0110` | `0` | `1` | `0` | `0` |
| 13 | Shift Right | `1011` | `0000` | `111` (`SHR`) | `0101` | `0` | `1` | `0` | `0` |
| 14 | Unknown propagation | `1X10` | `0101` | `010` (`AND`) | `0X00` | `X` | `0` | `0` | `0` |
| 15 | Controlling value | `1X10` | `0001` | `010` (`AND`) | `0000` | `1` | `0` | `0` | `0` |

---

## 7. Future Website Circuits (Additive Roadmap)
1. **Release 1.5 — Deep Transistor-Level CMOS**: `TG_MUX2` (6T), Master-Slave `TG_DFF` (18T / 24T async-RST), `MIRROR_FA` (28T), `Wp/Wn` sizing & Elmore/RC delay intuition, `E = C_L·V_DD²` transition flashes, and 2D CMOS Stick Diagrams.
2. **Release 2 — 4-bit Stored-Program Harvard CPU (`cpu-4bit-harvard`)**: separate `4-bit` PC, `16×8-bit` Instruction ROM, Control Unit, `4×4-bit` Register File, `16×4-bit` Data RAM, reusing the Release 1 ALU core verbatim (16-opcode 8-bit ISA).
3. **Optional Release 3 — Shared-Bus CPU (`cpu-4bit-shared-bus`)**: introduces 4th logic state `'Z'` (high-impedance) via isolated `logic4.ts` to compare Harvard vs von Neumann shared buses.
4. **Additional Starter Candidate**: `4-bit Synchronous Counter & 7-Segment Decoder Pipeline` or `4-bit Priority Encoder & Magnitude Comparator Hub`.
