import { expect, test, type Page } from '@playwright/test';

interface SimSummary {
  circuitId: string;
  viewMode: 'system' | 'schematic' | 'xray';
  zoomPath: string[];
  tickIndex: number;
  maxTick: number;
  settled: boolean;
  clk: '0' | '1' | 'X';
  rst: '0' | '1' | 'X';
  regMode: '0' | '1' | 'X';
  outputs: Record<string, string>;
  changedNetsCount: number;
  causalNet: string | null;
  diffEnabled: boolean;
}

async function readSummary(page: Page): Promise<SimSummary> {
  const raw = await page
    .locator('[data-sim-summary]')
    .first()
    .getAttribute('data-sim-summary');
  expect(raw).toBeTruthy();
  return JSON.parse(raw!) as SimSummary;
}

test.describe('Layer 6 vertical slice: alu-4bit-datapath', () => {
  test('F1, F2, F3: loads cleanly, computes 1111 + 0001, latches on clock, steps ticks', async ({
    page,
  }) => {
    const errors: string[] = [];
    const badHttp: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) badHttp.push(`${r.status()} ${r.url()}`);
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    // F1: System SVG + PulseOverlay + zero drawers + zero breadboard copy
    await expect(page.locator('svg[aria-label*="system signal-flow"]')).toBeVisible();
    await expect(page.getByTestId('pulse-overlay')).toBeVisible();
    await expect(page.getByTestId('zoom-node-reg-4bit')).toHaveCount(1);
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.toLowerCase()).not.toContain('breadboard');

    // Initial default: 3 + 4 = 7, RES_REG = XXXX
    let s = await readSummary(page);
    expect(s.outputs['ALU_OUT']).toBe('0111');
    expect(s.outputs['RES_REG']).toBe('XXXX');
    expect(s.clk).toBe('0');

    // F2: Flip A from 0011 -> 1111 (toggle bits 2 and 3), B from 0100 -> 0001 (toggle bits 2 and 0)
    await page.getByTestId('input-in-a-bit-2').click();
    await page.getByTestId('input-in-a-bit-3').click();
    await page.getByTestId('input-in-b-bit-2').click();
    await page.getByTestId('input-in-b-bit-0').click();

    s = await readSummary(page);
    expect(s.outputs['ALU_OUT']).toBe('0000');
    expect(s.maxTick).toBe(12);
    await expect(page.getByTestId('output-out-raw')).toContainText('0');

    // F3: tick-reset -> tick-step advances tickIndex 0 -> 1 -> 2 -> ...
    await page.getByTestId('tick-reset').click();
    s = await readSummary(page);
    expect(s.tickIndex).toBe(0);
    await page.getByTestId('tick-step').click();
    await page.getByTestId('tick-step').click();
    s = await readSummary(page);
    expect(s.tickIndex).toBe(2);
    await expect(page.getByTestId('tick-readout')).toContainText('t = 2 / 12');

    // Play & pause cleanly
    await page.getByTestId('clock-play').click();
    await page.waitForTimeout(250);
    await page.getByTestId('clock-play').click();

    // Clock rising edge latches RES_REG=0000 and FLAGS=1100 (Z=1, C=1, N=0, V=0)
    await page.getByTestId('clock-step').click();
    s = await readSummary(page);
    expect(s.outputs['RES_REG']).toBe('0000');
    expect(s.outputs['FLAGS']).toBe('1100');
    expect(s.outputs['FLAG_C']).toBe('1');
    expect(s.outputs['FLAG_Z']).toBe('1');
    expect(s.clk).toBe('0');

    expect(errors).toEqual([]);
    expect(badHttp).toEqual([]);
  });

  test('F9, F10: share link restores state in fresh context; bad URL shows dismissible notice', async ({
    browser,
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/circuits/alu-4bit-datapath?a=1010&b=0101&mode=1');
    await expect.poll(async () => (await readSummary(page)).regMode).toBe('1');

    await page.getByTestId('share-copy').click();
    await expect(page.getByText('Link copied')).toBeVisible();
    const sharedUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(sharedUrl).toContain('v=1');
    expect(sharedUrl).toContain('a=1010');
    expect(sharedUrl).toContain('b=0101');
    expect(sharedUrl).toContain('mode=1');

    const freshCtx = await browser.newContext();
    const freshPage = await freshCtx.newPage();
    await freshPage.goto(sharedUrl);
    await expect.poll(async () => (await readSummary(freshPage)).regMode).toBe('1');
    // Verify ?present=1 hides ShareButton and exits on Esc
    await freshPage.goto('/circuits/alu-4bit-datapath?mode=1&present=1');
    await expect(freshPage.locator('[data-present="true"]')).toHaveCount(1);
    await expect(freshPage.getByTestId('share-copy')).toHaveCount(0);
    await freshPage.keyboard.press('Escape');
    await expect(freshPage.locator('[data-present="false"]')).toHaveCount(1);
    await freshCtx.close();

    // F10: Legacy ?view=breadboard triggers dismissible invalid-url-notice
    await page.goto('/circuits/alu-4bit-datapath?view=breadboard&a=999');
    await expect(page.getByTestId('invalid-url-notice')).toBeVisible();
    const afterBad = await readSummary(page);
    expect(afterBad.viewMode).toBe('system');
    await page.getByTestId('invalid-url-dismiss').click();
    await expect(page.getByTestId('invalid-url-notice')).toHaveCount(0);
  });

  test('F12, F13, F14, F16 + calm 404: keyboard, responsive, dual theme, minimalism', async ({
    page,
  }) => {
    // 404 check
    const res404 = await page.goto('/circuits/does-not-exist');
    expect(res404?.status()).toBe(404);
    await expect(page.getByText('Circuit not found')).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    // F16: >= 85% open canvas (header + bottom playback pill occupy < 15% of viewport)
    const chromeAreaRatio = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const header = document.querySelector('header')?.getBoundingClientRect();
      const nav = document.querySelector('nav')?.getBoundingClientRect();
      const headerArea = header ? header.width * header.height : 0;
      const navArea = nav ? nav.width * nav.height : 0;
      return (headerArea + navArea) / (vw * vh);
    });
    expect(chromeAreaRatio).toBeLessThan(0.15);

    // F12: Keyboard toggles input bit via focus + Enter
    const bitBtn = page.getByTestId('input-in-a-bit-0');
    await bitBtn.focus();
    await page.keyboard.press('Enter');
    const afterKey = await readSummary(page);
    expect(afterKey.outputs['ALU_OUT']).toBe('0110'); // 0010 + 0100 = 0110

    // F14: Theme toggle switches data-theme
    await page.getByTestId('theme-toggle').click();
    const theme1 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.getByTestId('theme-toggle').click();
    const theme2 = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(theme1).not.toBe(theme2);

    // F13: Zero horizontal overflow on phone, tablet, and desktop
    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
