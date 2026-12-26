# L1: Guided Walkthroughs

Release 1 contains **no quizzes or exams**. Learning happens through open exploration plus **6 optional, non-blocking guided walkthroughs** on `alu-4bit-datapath`.

Every walkthrough lives in `src/content/walkthroughs/wt-01.ts`–`wt-06.ts` (typed config validated by Zod) paired with short plain-English `.mdx` notes (`<= 2` sentences per step, `<= 5` steps per walkthrough).

Walkthrough rules:
- Loading a step applies its deterministic `preset`, switches `view`/`zoomPath`, pins listed probes (max `4`), and highlights listed nets.
- **2-phase clock rule**: when a preset or step sets `action: 'triggerClockRising'`, `loadWalkthrough` **first** applies and settles the combinational inputs (`advanceStimulus(..., 'none')`), and **then** runs `stepClockEdge()` so `RES_REG`/`FLAG_REG` latch the new preset's `ALU_OUT` (preserving the prior step's settled snapshot as `prevSettledSnapshot` whenever `diffEnabled: true`).
- **MDX KaTeX rule**: keep prose Unicode characters such as em-dash `—` strictly outside `$...$` math blocks (`rehype-katex` strict mode flags `—` inside math).
- Stepping **never traps focus** and **never locks manual switches, swaps, or zoom navigation**.
- Walkthrough card starts **collapsed** on workspace load.

---

## WT-01: Your First Signal Journey (`ADD 3 + 4`)
- **Goal**: Follow a signal from input switches, through the ALU, across a rising clock edge, to the output displays.
- **Preset**: `A = '0011'` (3), `B = '0100'` (4), `OP = '000'` (`ADD`), `REG_MODE = '0'`, `RST = '0'`, `CLK = '0'`.
- **Steps (3)**:
  1. `view: system`, `zoom: []`, highlight `['A', 'B', 'ALU_OUT', 'RES_REG']`. Notice `out-raw` (`ALU_OUT`) already shows `7` while `out-res` (`RES_REG`) stays `'XXXX'` (`—`) until clocked — combinational vs sequential.
  2. `view: schematic`, `zoom: ['adder-4bit']`. Note `C1..C4 = 0` for `3 + 4` (no carry ripple needed; `S0..S2` evaluate in parallel). Flip `B[0]` `0 → 1` (`3 + 5 = 8`), reset ticks (`action: 'tickReset'`), and step `0 → 12` to watch `C1 → C2 → C3` ripple across `FA0..FA2` (`ADD_SUM=1000` at `t=8`, `ALU_OUT=1000` at `t=10`).
  3. Restore `A = '0011', B = '0100', OP = '000'`, `view: system`, `zoom: []`, `action: 'triggerClockRising'`. Watch `7` latch onto both `out-res` (`seven-seg-hex`: `7`) and `out-res-bits` (`led-bank`: `0111`).

## WT-02: Watching Carry Ripple (`15 + 1`)
- **Goal**: Watch why multi-stage digital logic takes time by following a carry bit rippling across four full adders.
- **Preset**: `A = '1111'` (15), `B = '0001'` (1), `OP = '000'` (`ADD`), `REG_MODE = '0'`, `RST = '0'`, `CLK = '0'` (on `WT-02` load, seed `prevSettled` from the clean pre-carry baseline `0011 + 0100` before applying `1111 + 0001` so repeated launches always replay `t = 0 → 12`).
- **Steps (3)**:
  1. `view: schematic`, `zoom: ['adder-4bit']`, pin `['C1', 'C2', 'C3', 'C4']` (fills all 4 pinned-probe slots), expand `TimingStrip`. Step from `t = 0 → 8` to watch `FA0` (`t=2`), `FA1` (`t=4`), `FA2` (`t=6`), and `FA3` (`t=8`) propagate `1` down the carry chain.
  2. Continue stepping `t = 8 → 12`. Observe `ALU_OUT = '0000'` at `t = 10` and `FLAG_Z_RAW = 1`, `FLAG_C_RAW = 1` at `t = 12`.
  3. Read the staircase wave on `TimingStrip` showing each full-adder stage lagging the previous one by exactly `2` ticks.

## WT-03: Negative Numbers & Signed Overflow (`+7 + +1`)
- **Goal**: Separate unsigned **Carry (`C`)** from signed **Overflow (`V`)** in 4-bit two's complement.
- **Preset (Steps 1–2)**: `A = '0111'` (+7), `B = '0001'` (+1), `OP = '000'` (`ADD`), `REG_MODE = '0'`, `action: 'triggerClockRising'`.
- **Steps (3)**:
  1. `view: system`, `zoom: []`, highlight `['RES_REG', 'FLAGS']`. Hover `out-res` to inspect Unsigned `8` and Signed `−8` side by side on the exact same bits (`1000`).
  2. `view: schematic`, `zoom: ['flag-unit']`. Observe `C = 0` (unsigned math succeeded) while `N = 1` and `V = 1` (`c3 XOR c4 = 1 ^ 0 = 1`, signed overflow occurred).
  3. Apply Step-3 preset `A = '0011'` (3), `B = '0101'` (5), `OP = '001'` (`SUB`), `action: 'triggerClockRising'`, `diffEnabled: true`. Observe `1110` (`14` unsigned / `−2` signed) with `C = 0` (borrow), `N = 1`, `V = 0`, and changed wires highlighted.

## WT-04: Inside a Gate — CMOS Transistor X-Ray (`NOT`, `NAND2`, `NOR2`)
- **Goal**: Connect `0`/`1` logic gates to complementary **pMOS pull-up** and **nMOS pull-down** transistor networks.
- **Preset**: `A = '1010'`, `B = '1100'`, `OP = '010'` (`AND`), `REG_MODE = '0'`.
- **Steps (3)**:
  1. `view: xray`, `zoom: ['NOT']`. Toggle input `0 ↔ 1`: watch pMOS conduct cleanly to `VDD` on `0` and nMOS conduct cleanly to `GND` on `1`.
  2. `view: xray`, `zoom: ['NAND2']`. Observe parallel pMOS (top) vs series nMOS (bottom). Cycle `(0,0), (0,1), (1,0), (1,1)` — pull-down conducts only at `(1,1)`.
  3. `view: xray`, `zoom: ['NOR2']`. Contrast with series pMOS (top) vs parallel nMOS (bottom) — pull-up conducts only at `(0,0)`.

## WT-05: Causal Cone & Unknown (`X`) Propagation
- **Goal**: Trace upstream wiring from an output and observe how `0` masks `'X'` in an `AND` gate.
- **Preset**: Swap `in-a` to `const-rail`, set `A = '1X10'`, `B = '0101'`, `OP = '010'` (`AND`), `REG_MODE = '0'`.
- **Steps (3)**:
  1. `view: schematic`, `zoom: []`, `selectedCausalNet: 'ALU_OUT:2'`. Every upstream net structurally wired to `ALU_OUT[2]` lights up while unrelated paths dim to `22%`.
  2. Highlight `['ALU_OUT', 'FLAG_Z_RAW', 'FLAG_N_RAW']`. Observe `ALU_OUT = '0X00'` (`b2: X & 1 = X`), forcing `FLAG_Z_RAW = 'X'` while `FLAG_N_RAW = 0` (`b3` is known `0`).
  3. Apply Step-3 preset `B = '0001'`. Watch `0` act as the controlling value for `AND` (`0 & X = 0`), collapsing `ALU_OUT` to `'0000'` and `FLAG_Z_RAW` to `1`.

## WT-06: Swapping I/O Devices on the Same Core
- **Goal**: Prove that separating processing logic from display devices lets you read one signal many ways without altering the math.
- **Preset**: `A = '1011'` (11), `B = '0010'` (2), `OP = '000'` (`ADD`), `REG_MODE = '0'`, `action: 'triggerClockRising'`.
- **Steps (3)**:
  1. `view: system`, `zoom: []`, `slotDevices: { 'out-res': 'seven-seg-hex' }`. Confirm `RES_REG` displays `d` (`1101`, `13` unsigned / `−3` signed).
  2. Swap `out-res` to `value-readout` and cycle format (`Hex → Unsigned → Signed → Binary → 3-State`), then swap to `led-bar`.
  3. Swap `out-zero` (`FLAG_Z`, not in the 6 default channels) to `timing-tap` and open `TimingStrip` — confirms a 7th channel appends cleanly while `ALU_OUT` and `RES_REG` remain `'1101'` throughout every swap.
