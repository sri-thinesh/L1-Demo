import { expect, test, type Page } from '@playwright/test';

interface SimSummary {
  viewMode: 'system' | 'schematic' | 'xray';
  zoomPath: string[];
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

test.describe('Layer 10 timing strip & guided walkthroughs', () => {
  test('F7: opens Canvas 2D timing strip and caps rolling buffer at 64 entries', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    // Collapsed by default
    await expect(page.getByTestId('timing-strip')).toHaveCount(0);

    // Toggle open
    await page.getByTestId('timing-toggle').click();
    const strip = page.getByTestId('timing-strip');
    await expect(strip).toBeVisible();
    await expect(strip).toHaveAttribute('data-channel-count', '6');

    // Pump 70 toggles and assert hard cap at 64 samples
    const bitBtn = page.getByTestId('input-in-b-bit-0');
    for (let i = 0; i < 70; i += 1) {
      await bitBtn.click();
    }
    await expect(strip).toHaveAttribute('data-history-length', '64');
  });

  test('F8: steps through WT-01..WT-06 non-blockingly and verifies MDX notes render cleanly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath');

    await page.getByTestId('walkthrough-toggle').click();
    await expect(page.getByTestId('walkthrough-card')).toBeVisible();

    for (const wtId of ['wt-01', 'wt-02', 'wt-03', 'wt-04', 'wt-05', 'wt-06']) {
      await page
        .getByTestId('walkthrough-card')
        .getByRole('button', { name: new RegExp(wtId, 'i') })
        .click();
      await expect(page.getByTestId('walkthrough-card')).toContainText(
        new RegExp(`${wtId} · Step 1 / 3`, 'i'),
      );

      // Verify walkthrough never locks user controls (next/prev stay crisp)
      await page.getByTestId('walkthrough-next').click();
      await expect(page.getByTestId('walkthrough-card')).toContainText('Step 2 / 3');
      await page.getByTestId('walkthrough-next').click();
      await expect(page.getByTestId('walkthrough-card')).toContainText('Step 3 / 3');
      await page.getByTestId('walkthrough-prev').click();
      await expect(page.getByTestId('walkthrough-card')).toContainText('Step 2 / 3');

      if (wtId === 'wt-04') {
        expect((await readSummary(page)).viewMode).toBe('xray');
      }
      if (wtId === 'wt-06') {
        await page.getByTestId('walkthrough-next').click();
        await expect(page.getByTestId('timing-strip')).toBeVisible();
        await expect(page.getByTestId('timing-strip')).toHaveAttribute(
          'data-channel-count',
          '7',
        );
      }

      await page.getByTestId('walkthrough-close').click();
      await page.getByTestId('walkthrough-toggle').click();
    }
  });

  test('full F9: share URL round-trips non-default taps= channel list', async ({
    browser,
    context,
    page,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/circuits/alu-4bit-datapath?taps=CLK,C1,C2,ALU_OUT');

    await page.getByTestId('timing-toggle').click();
    await expect(page.getByTestId('timing-strip')).toHaveAttribute(
      'data-channel-count',
      '4',
    );

    await page.getByTestId('share-copy').click();
    await expect(page.getByText('Link copied')).toBeVisible();
    const sharedUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(sharedUrl).toContain('taps=CLK%2CC1%2CC2%2CALU_OUT');

    const freshCtx = await browser.newContext();
    const freshPage = await freshCtx.newPage();
    await freshPage.goto(sharedUrl);
    await freshPage.getByTestId('timing-toggle').click();
    await expect(freshPage.getByTestId('timing-strip')).toHaveAttribute(
      'data-channel-count',
      '4',
    );
    await freshCtx.close();
  });
});
