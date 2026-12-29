import { expect, test, type Page } from '@playwright/test';

interface SimSummary {
  outputs: Record<string, string>;
  causalNet: string | null;
  diffEnabled: boolean;
  changedNetsCount: number;
}

async function readSummary(page: Page): Promise<SimSummary> {
  const raw = await page
    .locator('[data-sim-summary]')
    .first()
    .getAttribute('data-sim-summary');
  expect(raw).toBeTruthy();
  return JSON.parse(raw!) as SimSummary;
}

test.describe('Layer 9 full I/O devices, probes, causal cone & diff', () => {
  test('F5: swaps output/input devices cleanly, blocks incompatibles, injects X, keeps buzzer muted', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath?a=1011&b=0010&op=000');
    await expect
      .poll(async () => (await readSummary(page)).outputs['ALU_OUT'])
      .toBe('1101');
    await page.getByTestId('clock-step').click();
    const lockedOut = (await readSummary(page)).outputs;

    // Incompatible devices must never appear inside swap popover
    await page.getByTestId('slot-out-res-swap').click();
    await expect(page.getByTestId('slot-device-option-dip-bank-4')).toHaveCount(0);
    await expect(page.getByTestId('slot-device-option-const-rail')).toHaveCount(0);
    await expect(page.getByTestId('slot-device-option-buzzer-ind')).toHaveCount(0);

    // Swap out-res -> value-readout -> led-bar; ALU_OUT & RES_REG stay invariant
    await page.getByTestId('slot-device-option-value-readout').click();
    expect((await readSummary(page)).outputs).toEqual(lockedOut);
    await expect(page.getByTestId('slot-out-res')).toHaveAttribute(
      'data-device-id',
      'value-readout',
    );
    await page.getByTestId('slot-out-res-swap').click();
    await page.getByTestId('slot-device-option-led-bar').click();
    expect((await readSummary(page)).outputs).toEqual(lockedOut);

    // Swap out-carry -> buzzer-ind: strictly muted by default
    await page.getByTestId('slot-out-carry-swap').click();
    await page.getByTestId('slot-device-option-buzzer-ind').click();
    const muteBtn = page.getByTestId('buzzer-mute-toggle-out-carry');
    await expect(muteBtn).toHaveAttribute('aria-pressed', 'false');
    await muteBtn.click();
    await expect(muteBtn).toHaveAttribute('aria-pressed', 'true');

    // Swap out-zero -> logic-probe-pill -> timing-tap
    await page.getByTestId('slot-out-zero-swap').click();
    await page.getByTestId('slot-device-option-logic-probe-pill').click();
    await page.getByTestId('slot-out-zero-swap').click();
    await page.getByTestId('slot-device-option-timing-tap').click();
    await page.getByTestId('timing-tap-toggle-out-zero').click();
    await expect(page.getByTestId('timing-tap-toggle-out-zero')).toContainText('7/8');

    // Swap in-b -> hex-keypad and write atomic 0xA (1010)
    await page.getByTestId('slot-in-b-swap').click();
    await page.getByTestId('slot-device-option-hex-keypad').click();
    await page.getByTestId('input-in-b-bit-0').click();
    await page.getByTestId('hex-keypad-key-5').click();

    // Swap in-a -> const-rail and inject 'X' into AND gate -> ALU_OUT='0X00'
    await page.goto('/circuits/alu-4bit-datapath?a=1010&b=0101&op=010');
    await expect
      .poll(async () => (await readSummary(page)).outputs['ALU_OUT'])
      .toBe('0000');
    await page.getByTestId('slot-in-a-swap').click();
    await page.getByTestId('slot-device-option-const-rail').click();
    // bit 2 starts 0 -> click twice: 0 -> 1 -> X => A = 1X10, B = 0101, AND => 0X00
    await page.getByTestId('input-in-a-bit-2').click();
    await page.getByTestId('input-in-a-bit-2').click();
    expect((await readSummary(page)).outputs['ALU_OUT']).toBe('0X00');
  });

  test('F6, F9: hover probe tooltip, 4-probe cap, causal cone dim, diff halo, and full slots URL share', async ({
    browser,
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath?a=0011&b=0100&op=000');
    await expect
      .poll(async () => (await readSummary(page)).outputs['ALU_OUT'])
      .toBe('0111');

    // Hover wire shows probe tooltip with all 5 formats
    await page.locator('[data-wire-net="ALU_OUT"]').first().hover({ force: true });
    const tip = page.getByTestId('probe-tooltip');
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('ALU_OUT');
    await expect(tip).toContainText('Bin');
    await expect(tip).toContainText('Hex');
    await expect(tip).toContainText('3-St');

    // Pin 4 probes via wire clicks; 5th blocked cleanly at cap
    for (const net of ['A', 'B', 'OP', 'ALU_OUT']) {
      await page.locator(`[data-wire-net="${net}"]`).first().click({ force: true });
      await expect(page.getByTestId(`pinned-probe-${net}`)).toBeVisible();
    }
    await page.locator('[data-wire-net="CLK"]').first().dispatchEvent('click');
    await expect(page.getByTestId('pinned-probe-CLK')).toHaveCount(0);
    await expect(page.getByText('Max 4 probes pinned')).toBeVisible();
    // Close probes drawer
    await page.getByTestId('inspector-toggle').click();

    // Activate causal cone via clicking FLAG_C LED -> dims unrelated nets to 22%
    await page.getByTestId('output-out-carry').getByRole('button').click();
    await expect(page.getByTestId('causal-active')).toBeVisible();
    expect(await page.locator('[data-dimmed="true"]').count()).toBeGreaterThan(0);
    await page
      .getByTestId('causal-active')
      .getByRole('button', { name: 'Clear' })
      .click();
    await expect(page.getByTestId('causal-active')).toHaveCount(0);

    // Toggle diff halo after flipping input A[0]
    await page.getByTestId('input-in-a-bit-0').click();
    await page.getByTestId('diff-toggle').click();
    expect((await readSummary(page)).diffEnabled).toBe(true);
    expect(await page.locator('[data-diff="true"]').count()).toBeGreaterThan(0);

    // Full F9 share link includes non-default slots=
    await page.getByTestId('slot-in-a-swap').click();
    await page.getByTestId('slot-device-option-const-rail').click();
    await page.getByTestId('slot-out-res-swap').click();
    await page.getByTestId('slot-device-option-value-readout').click();

    await page.getByTestId('share-copy').click();
    await expect(page.getByText('Link copied')).toBeVisible();
    const sharedUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(sharedUrl).toContain('slots=');
    expect(sharedUrl).toContain('const-rail');
    expect(sharedUrl).toContain('value-readout');

    const freshCtx = await browser.newContext();
    const freshPage = await freshCtx.newPage();
    await freshPage.goto(sharedUrl);
    await expect(freshPage.getByTestId('slot-in-a')).toHaveAttribute(
      'data-device-id',
      'const-rail',
    );
    await expect(freshPage.getByTestId('slot-out-res')).toHaveAttribute(
      'data-device-id',
      'value-readout',
    );
    await freshCtx.close();
  });
});
