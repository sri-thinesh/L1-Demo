import { expect, test } from '@playwright/test';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function luminance({ r, g, b }: Rgb): number {
  const ch = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseRgb(str: string): Rgb {
  const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) throw new Error(`Cannot parse color '${str}'`);
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
}

test.describe('Layer 12: polish, minimalism & hardening (F12–F16)', () => {
  test('F12: keyboard navigation, Escape closes popovers, visible focus ring, >= 44px drawer targets', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath?a=999');

    // URL notice dismiss button >= 44x44 and keyboard operable
    const noticeDismiss = page.getByTestId('invalid-url-dismiss');
    await expect(noticeDismiss).toBeVisible();
    const dismissBox = await noticeDismiss.boundingBox();
    expect(dismissBox!.width).toBeGreaterThanOrEqual(44);
    expect(dismissBox!.height).toBeGreaterThanOrEqual(44);
    await noticeDismiss.focus();
    const outlineStyle = await noticeDismiss.evaluate(
      (el) => getComputedStyle(el).outlineStyle,
    );
    expect(outlineStyle).not.toBe('none');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('invalid-url-notice')).toHaveCount(0);

    // Slot swap popover opens & closes via keyboard; option height >= 44px
    const swapBtn = page.getByTestId('slot-out-res-swap');
    await swapBtn.focus();
    await page.keyboard.press('Enter');
    const opt = page.getByTestId('slot-device-option-led-bar');
    await expect(opt).toBeVisible();
    expect((await opt.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Escape');
    await expect(opt).toBeHidden();

    // View tabs switch via keyboard
    await page.getByTestId('view-switch-schematic').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sim-summary]')).toHaveAttribute(
      'data-sim-summary',
      /"viewMode":"schematic"/,
    );
    await page.getByTestId('view-switch-xray').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('xray-output')).toBeVisible();
    await page.getByTestId('view-switch-system').focus();
    await page.keyboard.press('Enter');

    // Drawer close buttons >= 44x44
    await page.getByTestId('timing-toggle').click();
    const closeTiming = page.getByRole('button', { name: 'Close timing strip' });
    const ctBox = await closeTiming.boundingBox();
    expect(ctBox!.width).toBeGreaterThanOrEqual(44);
    expect(ctBox!.height).toBeGreaterThanOrEqual(44);
    await closeTiming.click();

    await page.getByTestId('inspector-toggle').click();
    const closeProbes = page.getByRole('button', { name: 'Close probes drawer' });
    const cpBox = await closeProbes.boundingBox();
    expect(cpBox!.width).toBeGreaterThanOrEqual(44);
    expect(cpBox!.height).toBeGreaterThanOrEqual(44);
    await closeProbes.click();

    await page.getByTestId('walkthrough-toggle').click();
    const closeWt = page.getByTestId('walkthrough-close');
    const cwBox = await closeWt.boundingBox();
    expect(cwBox!.width).toBeGreaterThanOrEqual(44);
    expect(cwBox!.height).toBeGreaterThanOrEqual(44);
    await closeWt.click();
  });

  test('F13: zero horizontal overflow across 375x812, 768x1024, and 1280x800 on all views', async ({
    page,
  }) => {
    const routes = [
      '/',
      '/circuits/alu-4bit-datapath',
      '/circuits/alu-4bit-datapath?view=schematic&zoom=adder-4bit',
      '/circuits/alu-4bit-datapath?view=xray&zoom=NAND2',
    ];
    for (const route of routes) {
      await page.goto(route);
      for (const vp of [
        { width: 375, height: 812 },
        { width: 768, height: 1024 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${route} overflow at ${vp.width}x${vp.height}`).toBe(false);
      }
    }
  });

  test('F14: light and dark themes maintain WCAG contrast targets', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    for (const theme of ['light', 'dark'] as const) {
      await page.evaluate((t) => {
        document.documentElement.dataset.theme = t;
      }, theme);

      const colors = await page.evaluate(() => {
        const probe = (cssVar: string) => {
          const el = document.createElement('div');
          el.style.color = `var(${cssVar})`;
          document.body.appendChild(el);
          const resolved = getComputedStyle(el).color;
          el.remove();
          return resolved;
        };
        return {
          bg: probe('--bg'),
          surface: probe('--surface'),
          textPrimary: probe('--text-primary'),
          textMuted: probe('--text-muted'),
          borderStrong: probe('--border-strong'),
          sig0: probe('--sig-0'),
          sig1: probe('--sig-1'),
          sigX: probe('--sig-x'),
          sigPulse: probe('--sig-pulse'),
        };
      });

      const bg = parseRgb(colors.bg);
      const surface = parseRgb(colors.surface);
      expect(contrastRatio(parseRgb(colors.textPrimary), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(parseRgb(colors.textMuted), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(parseRgb(colors.textMuted), surface)).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrastRatio(parseRgb(colors.borderStrong), bg)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(parseRgb(colors.sig0), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(parseRgb(colors.sig1), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(parseRgb(colors.sigX), bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(parseRgb(colors.sigPulse), bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('F15: prefers-reduced-motion suppresses PulseOverlay beads while keeping static signals live', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    // Trigger ripple calculation and step ticks while playing
    await page.getByTestId('input-in-a-bit-2').click();
    await page.getByTestId('input-in-a-bit-3').click();
    await page.getByTestId('input-in-b-bit-2').click();
    await page.getByTestId('input-in-b-bit-0').click();

    // Settled static output updates cleanly even under reduced motion
    const settledRaw = await page
      .locator('[data-sim-summary]')
      .first()
      .getAttribute('data-sim-summary');
    expect(settledRaw).toContain('"ALU_OUT":"0000"');

    await page.getByTestId('tick-reset').click();
    await page.getByTestId('clock-play').click();
    await page.waitForTimeout(220);

    const nonZeroPixels = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(
        '[data-testid="pulse-overlay"]',
      );
      if (!canvas) return -1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return -1;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i]! > 0) count += 1;
      }
      return count;
    });
    expect(nonZeroPixels).toBe(0);
    await page.getByTestId('clock-play').click();
  });

  test('F16: minimalism, >= 85% open canvas, zero breadboard copy, zero console errors/warnings across views', async ({
    page,
  }) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
      if (m.type() === 'warning') warnings.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    for (const url of [
      '/',
      '/circuits/alu-4bit-datapath',
      '/circuits/alu-4bit-datapath?view=schematic',
      '/circuits/alu-4bit-datapath?view=xray',
    ]) {
      await page.goto(url);
      const text = (await page.locator('body').innerText()).toLowerCase();
      expect(text, `breadboard copy on ${url}`).not.toContain('breadboard');
    }

    await page.goto('/circuits/alu-4bit-datapath');
    // Drawers default closed
    await expect(page.getByTestId('timing-strip')).toHaveCount(0);
    await expect(page.getByTestId('walkthrough-card')).toHaveCount(0);
    await expect(page.locator('aside[aria-label="Pinned probes"]')).toHaveCount(0);

    // >= 85% open canvas on desktop (subtract top bar, bottom playback pill, corner pills)
    const openRatio = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const header = document.querySelector('header')?.getBoundingClientRect();
      const nav = document
        .querySelector('nav[aria-label="Simulation playback"]')
        ?.getBoundingClientRect();
      const leftPill = document
        .querySelector('[data-testid="diff-toggle"]')
        ?.parentElement?.getBoundingClientRect();
      const rightPill = document
        .querySelector('[data-testid="zoom-fit"]')
        ?.parentElement?.getBoundingClientRect();
      const area = (r?: DOMRect) => (r ? r.width * r.height : 0);
      return (
        1 - (area(header) + area(nav) + area(leftPill) + area(rightPill)) / (vw * vh)
      );
    });
    expect(openRatio).toBeGreaterThanOrEqual(0.85);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });
});
