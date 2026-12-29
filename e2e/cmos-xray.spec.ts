import { expect, test, type Page } from '@playwright/test';

interface SimSummary {
  viewMode: 'system' | 'schematic' | 'xray';
  zoomPath: string[];
  xray?: {
    gate: 'NOT' | 'NAND2' | 'NOR2';
    inputs: (0 | 1 | 'X')[];
    output: 0 | 1 | 'X';
    pullup: 'on' | 'off' | 'unknown';
    pulldown: 'on' | 'off' | 'unknown';
    contention: boolean;
    floating: boolean;
  };
}

async function readSummary(page: Page): Promise<SimSummary> {
  const raw = await page
    .locator('[data-sim-summary]')
    .first()
    .getAttribute('data-sim-summary');
  expect(raw).toBeTruthy();
  return JSON.parse(raw!) as SimSummary;
}

// All 21 binding rows from MD files/CIRCUITS.md Section 5
const NOT_TABLE: readonly (readonly [
  0 | 1 | 'X',
  'on' | 'off' | 'unknown',
  'on' | 'off' | 'unknown',
  0 | 1 | 'X',
])[] = [
  [0, 'on', 'off', 1],
  [1, 'off', 'on', 0],
  ['X', 'unknown', 'unknown', 'X'],
];

const NAND2_TABLE: readonly (readonly [
  0 | 1 | 'X',
  0 | 1 | 'X',
  'on' | 'off' | 'unknown',
  'on' | 'off' | 'unknown',
  0 | 1 | 'X',
])[] = [
  [0, 0, 'on', 'off', 1],
  [0, 1, 'on', 'off', 1],
  [0, 'X', 'on', 'off', 1],
  [1, 0, 'on', 'off', 1],
  [1, 1, 'off', 'on', 0],
  [1, 'X', 'unknown', 'unknown', 'X'],
  ['X', 0, 'on', 'off', 1],
  ['X', 1, 'unknown', 'unknown', 'X'],
  ['X', 'X', 'unknown', 'unknown', 'X'],
];

const NOR2_TABLE: readonly (readonly [
  0 | 1 | 'X',
  0 | 1 | 'X',
  'on' | 'off' | 'unknown',
  'on' | 'off' | 'unknown',
  0 | 1 | 'X',
])[] = [
  [0, 0, 'on', 'off', 1],
  [0, 1, 'off', 'on', 0],
  [0, 'X', 'unknown', 'unknown', 'X'],
  [1, 0, 'off', 'on', 0],
  [1, 1, 'off', 'on', 0],
  [1, 'X', 'off', 'on', 0],
  ['X', 0, 'unknown', 'unknown', 'X'],
  ['X', 1, 'off', 'on', 0],
  ['X', 'X', 'unknown', 'unknown', 'X'],
];

async function setInputValue(page: Page, idx: number, target: 0 | 1 | 'X') {
  const btn = page.getByTestId(`xray-input-${idx}`);
  for (let tries = 0; tries < 3; tries += 1) {
    const s = await readSummary(page);
    if (s.xray?.inputs[idx] === target) return;
    await btn.click();
  }
  const finalState = await readSummary(page);
  expect(finalState.xray?.inputs[idx]).toBe(target);
}

test.describe('Layer 8 CMOS Transistor X-Ray view', () => {
  test('defaults to NOT from top tab and verifies all 21 states across NOT, NAND2, NOR2', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    // Direct X-Ray tab opens NOT by default
    await page.getByTestId('view-switch-xray').click();
    let s = await readSummary(page);
    expect(s.viewMode).toBe('xray');
    expect(s.zoomPath).toEqual(['NOT']);
    expect(s.xray?.gate).toBe('NOT');

    // NOT (3 states)
    for (const [a, pu, pd, y] of NOT_TABLE) {
      await setInputValue(page, 0, a);
      s = await readSummary(page);
      expect(s.xray?.pullup, `NOT(${a}) pullup`).toBe(pu);
      expect(s.xray?.pulldown, `NOT(${a}) pulldown`).toBe(pd);
      expect(s.xray?.output, `NOT(${a}) output`).toBe(y);
      expect(s.xray?.contention).toBe(false);
      expect(s.xray?.floating).toBe(false);
      await expect(page.getByTestId('xray-output')).toHaveText(`Y = ${y}`);
    }

    // NAND2 (9 states)
    await page.getByTestId('xray-gate-NAND2').click();
    for (const [a, b, pu, pd, y] of NAND2_TABLE) {
      await setInputValue(page, 0, a);
      await setInputValue(page, 1, b);
      s = await readSummary(page);
      expect(s.xray?.pullup, `NAND2(${a},${b}) pullup`).toBe(pu);
      expect(s.xray?.pulldown, `NAND2(${a},${b}) pulldown`).toBe(pd);
      expect(s.xray?.output, `NAND2(${a},${b}) output`).toBe(y);
      expect(s.xray?.contention).toBe(false);
      expect(s.xray?.floating).toBe(false);
      await expect(page.getByTestId('xray-output')).toHaveText(`Y = ${y}`);
    }

    // NOR2 (9 states)
    await page.getByTestId('xray-gate-NOR2').click();
    for (const [a, b, pu, pd, y] of NOR2_TABLE) {
      await setInputValue(page, 0, a);
      await setInputValue(page, 1, b);
      s = await readSummary(page);
      expect(s.xray?.pullup, `NOR2(${a},${b}) pullup`).toBe(pu);
      expect(s.xray?.pulldown, `NOR2(${a},${b}) pulldown`).toBe(pd);
      expect(s.xray?.output, `NOR2(${a},${b}) output`).toBe(y);
      expect(s.xray?.contention).toBe(false);
      expect(s.xray?.floating).toBe(false);
      await expect(page.getByTestId('xray-output')).toHaveText(`Y = ${y}`);
    }
  });

  test('zooms from Schematic logic-unit-4bit gate into X-Ray and returns via keyboard breadcrumb', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    await page.getByTestId('view-switch-schematic').click();
    await page.getByTestId('zoom-node-logic-unit-4bit').click();
    await page.getByTestId('xray-link-NOT').click();

    await expect(page.getByTestId('xray-gate-NOT')).toBeVisible();
    expect((await readSummary(page)).viewMode).toBe('xray');

    // Keyboard return via BreadcrumbBar
    const schBtn = page
      .getByTestId('zoom-breadcrumb')
      .getByRole('button', { name: 'Schematic' });
    await schBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('svg[aria-label*="top-level schematic"]')).toBeVisible();
  });
});
