import { expect, test, type Page } from '@playwright/test';

interface SimSummary {
  circuitId: string;
  viewMode: 'system' | 'schematic' | 'xray';
  zoomPath: string[];
  tickIndex: number;
  maxTick: number;
  outputs: Record<string, string>;
}

async function readSummary(page: Page): Promise<SimSummary> {
  const raw = await page
    .locator('[data-sim-summary]')
    .first()
    .getAttribute('data-sim-summary');
  expect(raw).toBeTruthy();
  return JSON.parse(raw!) as SimSummary;
}

test.describe('Layer 7 schematic view & multi-level zoom', () => {
  test('F4: traverses System <-> Schematic <-> all 5 sub-circuits with invariant outputs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath?a=1011&b=0010&op=000');
    await expect
      .poll(async () => (await readSummary(page)).outputs['ALU_OUT'])
      .toBe('1101');

    const baseOutputs = (await readSummary(page)).outputs;

    // Switch to top-level Schematic
    await page.getByTestId('view-switch-schematic').click();
    await expect(page.locator('svg[aria-label*="top-level schematic"]')).toBeVisible();
    expect((await readSummary(page)).outputs).toEqual(baseOutputs);
    expect((await readSummary(page)).viewMode).toBe('schematic');

    // Zoom into all 5 sub-circuits and return via breadcrumb
    const subCircuits: readonly { id: string; aria: string }[] = [
      { id: 'adder-4bit', aria: '4-bit ripple-carry adder schematic' },
      { id: 'logic-unit-4bit', aria: '4-bit logic and shift unit schematic' },
      { id: 'mux-8to1', aria: '8 to 1 output multiplexer schematic' },
      { id: 'flag-unit', aria: 'Status flag unit schematic' },
      { id: 'reg-4bit', aria: '4-bit edge-triggered register schematic' },
    ];

    for (const sub of subCircuits) {
      await expect(page.getByTestId(`zoom-node-${sub.id}`)).toHaveCount(1);
      await page.getByTestId(`zoom-node-${sub.id}`).click();
      await expect(page.locator(`svg[aria-label="${sub.aria}"]`)).toBeVisible();
      const zoomed = await readSummary(page);
      expect(zoomed.zoomPath).toEqual([sub.id]);
      expect(zoomed.outputs).toEqual(baseOutputs);

      // Return to top-level Schematic via BreadcrumbBar
      await page
        .getByTestId('zoom-breadcrumb')
        .getByRole('button', { name: 'Schematic' })
        .click();
      await expect(page.locator('svg[aria-label*="top-level schematic"]')).toBeVisible();
    }

    // Return to System via BreadcrumbBar
    await page
      .getByTestId('zoom-breadcrumb')
      .getByRole('button', { name: 'System' })
      .click();
    await expect(page.locator('svg[aria-label*="system signal-flow"]')).toBeVisible();
    expect((await readSummary(page)).outputs).toEqual(baseOutputs);
  });

  test('renders ripple-carry FA0..FA3 propagating C1..C4 tick by tick on 1111 + 0001', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    // Start from zero-carry baseline 1111 + 0000, then flip B[0] -> 1 to launch 1111 + 0001
    await page.goto('/circuits/alu-4bit-datapath?a=1111&b=0000&op=000');
    await expect
      .poll(async () => (await readSummary(page)).outputs['ALU_OUT'])
      .toBe('1111');
    await page.getByTestId('input-in-b-bit-0').click();
    await expect.poll(async () => (await readSummary(page)).maxTick).toBe(12);

    // Open adder-4bit sub-circuit schematic
    await page.getByTestId('view-switch-schematic').click();
    await page.getByTestId('zoom-node-adder-4bit').click();
    await expect(
      page.locator('svg[aria-label="4-bit ripple-carry adder schematic"]'),
    ).toBeVisible();

    await page.getByTestId('tick-reset').click();
    await expect(page.getByTestId('carry-label-C1')).toHaveText('C1=0');
    await expect(page.getByTestId('carry-label-C4')).toHaveText('C4=0');

    // t = 2 -> C1=1
    await page.getByTestId('tick-step').click();
    await page.getByTestId('tick-step').click();
    await expect(page.getByTestId('carry-label-C1')).toHaveText('C1=1');
    await expect(page.getByTestId('carry-label-C2')).toHaveText('C2=0');

    // t = 4 -> C2=1
    await page.getByTestId('tick-step').click();
    await page.getByTestId('tick-step').click();
    await expect(page.getByTestId('carry-label-C2')).toHaveText('C2=1');

    // t = 6 -> C3=1
    await page.getByTestId('tick-step').click();
    await page.getByTestId('tick-step').click();
    await expect(page.getByTestId('carry-label-C3')).toHaveText('C3=1');

    // t = 8 -> C4=1
    await page.getByTestId('tick-step').click();
    await page.getByTestId('tick-step').click();
    await expect(page.getByTestId('carry-label-C4')).toHaveText('C4=1');
  });
});
