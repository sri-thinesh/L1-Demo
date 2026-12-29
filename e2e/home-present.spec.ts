import { expect, test } from '@playwright/test';

const WT_IDS = ['wt-01', 'wt-02', 'wt-03', 'wt-04', 'wt-05', 'wt-06'] as const;

test.describe('Layer 11: minimal Home & Present mode', () => {
  test('Home stays minimal, switches theme, and navigates cleanly to circuit and WT-01..WT-06', async ({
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
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'L1', level: 1 })).toBeVisible();
    await expect(page.getByTestId('home-circuit-card-alu-4bit-datapath')).toBeVisible();
    for (const wtId of WT_IDS) {
      await expect(page.getByTestId(`home-walkthrough-link-${wtId}`)).toBeVisible();
    }

    // Zero search inputs, filters, breadboard copy, or forbidden placeholder copy
    await expect(page.locator('input[type="search"], input[type="text"]')).toHaveCount(0);
    const bodyText = (await page.locator('body').innerText()).toLowerCase();
    for (const banned of [
      'breadboard',
      'lorem ipsum',
      'todo',
      'tbd',
      'coming soon',
      'headline goes here',
    ]) {
      expect(bodyText).not.toContain(banned);
    }

    // Responsive overflow check
    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Home overflow at ${vp.width}x${vp.height}`).toBe(false);
    }

    // Theme toggle works on Home
    await page.getByTestId('theme-toggle').click();
    const theme1 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.getByTestId('theme-toggle').click();
    const theme2 = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(theme1).not.toBe(theme2);

    // Primary circuit card opens workspace
    await page
      .getByTestId('home-circuit-card-alu-4bit-datapath')
      .getByRole('link')
      .click();
    await expect(page).toHaveURL(/\/circuits\/alu-4bit-datapath$/);
    await expect(page.locator('[data-sim-summary]')).toBeVisible();

    // Every guided walkthrough link opens the workspace with that walkthrough active
    for (const wtId of WT_IDS) {
      await page.goto('/');
      await page.getByTestId(`home-walkthrough-link-${wtId}`).click();
      await expect(page).toHaveURL(
        new RegExp(`/circuits/alu-4bit-datapath\\?wt=${wtId}`),
      );
      if (wtId === 'wt-02') {
        await expect(page.getByTestId('timing-strip')).toBeVisible();
      } else {
        await expect(page.getByTestId('walkthrough-card')).toBeVisible();
      }
    }

    expect(errors).toEqual([]);
    expect(badHttp).toEqual([]);
  });

  test('F11: Present mode on desktop (1280x800) hides secondary chrome, enlarges text/targets, exits cleanly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    // Open a drawer first, then verify Present mode hides it
    await page.getByTestId('timing-toggle').click();
    await expect(page.getByTestId('timing-strip')).toBeVisible();

    await page.getByTestId('present-toggle').click();
    await expect(page.locator('[data-present="true"]')).toHaveCount(1);

    // Secondary chrome hidden
    for (const testId of [
      'share-copy',
      'reset-setup',
      'theme-toggle',
      'diff-toggle',
      'timing-toggle',
      'inspector-toggle',
      'walkthrough-toggle',
      'timing-strip',
      'walkthrough-card',
    ]) {
      await expect(page.getByTestId(testId)).toHaveCount(0);
    }
    await expect(page.getByTestId('clock-rate-select')).toBeHidden();
    await expect(page.getByTestId('zoom-fit')).toBeHidden();
    await expect(page.locator('header a[href="/"]')).toHaveCount(0);

    // Base font >= 20px
    const baseFontPx = await page.evaluate(() => {
      const root = document.querySelector('[data-present="true"]');
      return root ? Number.parseFloat(getComputedStyle(root).fontSize) : 0;
    });
    expect(baseFontPx).toBeGreaterThanOrEqual(20);

    // Visible chrome control targets >= 56x56
    const controlBoxes = await page.evaluate(() => {
      const els = Array.from(
        document.querySelectorAll(
          '[data-present="true"] header button, [data-present="true"] header [role="tab"], [data-present="true"] nav[aria-label="Simulation playback"] button, [data-present="true"] [data-testid="present-exit"]',
        ),
      );
      return els
        .filter((el) => {
          const style = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return style.display !== 'none' && rect.width > 0 && rect.height > 0;
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            label: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '',
            w: r.width,
            h: r.height,
          };
        });
    });
    expect(controlBoxes.length).toBeGreaterThan(0);
    for (const box of controlBoxes) {
      expect(box.w, `${box.label} width`).toBeGreaterThanOrEqual(56);
      expect(box.h, `${box.label} height`).toBeGreaterThanOrEqual(56);
    }

    // Canvas width >= 60% and desktop open canvas area >= 90%
    const metrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const stage = document
        .querySelector('section[data-sim-summary]')
        ?.getBoundingClientRect();
      const floatingChrome = Array.from(
        document.querySelectorAll(
          '[data-present="true"] header [role="tablist"], [data-present="true"] [data-testid="present-exit"], [data-present="true"] nav[aria-label="Simulation playback"]',
        ),
      );
      let chromeArea = 0;
      for (const el of floatingChrome) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) chromeArea += r.width * r.height;
      }
      return {
        stageWidthRatio: stage ? stage.width / vw : 0,
        openAreaRatio: 1 - chromeArea / (vw * vh),
        overflow: document.documentElement.scrollWidth > vw,
      };
    });
    expect(metrics.stageWidthRatio).toBeGreaterThanOrEqual(0.6);
    expect(metrics.openAreaRatio).toBeGreaterThanOrEqual(0.9);
    expect(metrics.overflow).toBe(false);

    // Exit via present-exit button
    await page.getByTestId('present-exit').click();
    await expect(page.locator('[data-present="false"]')).toHaveCount(1);
    await expect(page.getByTestId('share-copy')).toBeVisible();
  });

  test('F11: ?present=1 on phone (375x812) has no overlap, >= 56px targets, and exits on Esc', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/circuits/alu-4bit-datapath?present=1');

    await expect(page.locator('[data-present="true"]')).toHaveCount(1);
    await expect(page.getByTestId('present-exit')).toBeVisible();
    await expect(page.getByTestId('mobile-view-switch')).toBeVisible();
    await expect(page.getByTestId('share-copy')).toHaveCount(0);

    const check = await page.evaluate(() => {
      const vw = window.innerWidth;
      const stage = document
        .querySelector('section[data-sim-summary]')
        ?.getBoundingClientRect();
      const exitRect = document
        .querySelector('[data-testid="present-exit"]')
        ?.getBoundingClientRect();
      const mobRect = document
        .querySelector('[data-testid="mobile-view-switch"] [role="tablist"]')
        ?.getBoundingClientRect();
      const pbRect = document
        .querySelector('nav[aria-label="Simulation playback"]')
        ?.getBoundingClientRect();

      const rectsOverlap = (a: DOMRect | undefined, b: DOMRect | undefined) => {
        if (!a || !b) return false;
        return !(
          a.right <= b.left ||
          a.left >= b.right ||
          a.bottom <= b.top ||
          a.top >= b.bottom
        );
      };

      const buttons = Array.from(
        document.querySelectorAll(
          '[data-present="true"] [data-testid="mobile-view-switch"] button, [data-present="true"] nav[aria-label="Simulation playback"] button, [data-present="true"] [data-testid="present-exit"]',
        ),
      ).filter((el) => {
        const r = el.getBoundingClientRect();
        return getComputedStyle(el).display !== 'none' && r.width > 0 && r.height > 0;
      });

      const minBtn = buttons.reduce(
        (acc, el) => {
          const r = el.getBoundingClientRect();
          return { w: Math.min(acc.w, r.width), h: Math.min(acc.h, r.height) };
        },
        { w: Infinity, h: Infinity },
      );

      return {
        overflow: document.documentElement.scrollWidth > vw,
        playbackClipped: pbRect
          ? document.querySelector('nav[aria-label="Simulation playback"]')!.scrollWidth >
            Math.ceil(pbRect.width)
          : false,
        stageWidthRatio: stage ? stage.width / vw : 0,
        exitOverlapsMobileTabs: rectsOverlap(exitRect, mobRect),
        mobileTabsOverlapPlayback: rectsOverlap(mobRect, pbRect),
        minBtn,
      };
    });

    expect(check.overflow).toBe(false);
    expect(check.playbackClipped).toBe(false);
    expect(check.stageWidthRatio).toBeGreaterThanOrEqual(0.6);
    expect(check.exitOverlapsMobileTabs).toBe(false);
    expect(check.mobileTabsOverlapPlayback).toBe(false);
    expect(check.minBtn.w).toBeGreaterThanOrEqual(56);
    expect(check.minBtn.h).toBeGreaterThanOrEqual(56);

    // Esc exits cleanly
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-present="false"]')).toHaveCount(1);
  });
});
