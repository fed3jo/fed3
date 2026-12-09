import { expect, test } from '@playwright/test';

const signalUrl = 'https://signal.group/#CjQKIMvzFHGHivU50NRWEL9ll0qYK4_rId2hi58meCPZhSdaEhAEsSszro-gxVxRTJwXWd9i';
const instagramUrl = 'https://www.instagram.com/fed3.ngo/';

test('communities page shows real field numbers, interactive motion graphic, and live Signal join flow', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  for (const locale of ['ar', 'en'] as const) {
    await page.setViewportSize({ width: 1280, height: 800 });
    const response = await page.goto(`/${locale}/communities/`);
    expect(response?.status()).toBe(200);

    const facts = page.locator('[data-community-facts]');
    await expect(facts).toBeVisible();
    await expect(facts).toContainText('17 / 30');
    await expect(facts).toContainText('6');

    const motion = page.locator('[data-community-motion]');
    await expect(motion).toBeVisible();
    await expect(motion).toHaveAttribute('data-motion-stage', 'network');
    await motion.locator('[data-stage-tab="individual"]').click();
    await expect(motion).toHaveAttribute('data-motion-stage', 'individual');
    await motion.locator('[data-stage-tab="circle"]').click();
    await expect(motion).toHaveAttribute('data-motion-stage', 'circle');
    await motion.locator('[data-stage-tab="network"]').click();
    await expect(motion).toHaveAttribute('data-motion-stage', 'network');

    const joinLink = page.locator(`[data-signal-join][href="${signalUrl}"]`);
    await expect(joinLink).toBeVisible();
    await expect(joinLink).toHaveAttribute('target', '_blank');
    expect(await joinLink.getAttribute('rel')).toContain('noopener');

    await expect(page.locator(`a[href="${instagramUrl}"]`).first()).toBeVisible();
    await expect(page.locator('[data-live-signal] a[href="' + signalUrl + '"]')).toBeVisible();

    await page.screenshot({ path: `test-results/communities-${locale}-desktop.png`, fullPage: true });
  }

  expect(errors).toEqual([]);
});

test('communities page fits portrait, landscape, tablet, and desktop without horizontal overflow', async ({ page }) => {
  const viewports = [
    { name: 'desktop', width: 1280, height: 800 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'mobile-portrait', width: 390, height: 844 },
    { name: 'mobile-landscape', width: 844, height: 390 },
  ] as const;

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const response = await page.goto('/ar/communities/');
    expect(response?.status()).toBe(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `Horizontal overflow at ${vp.name}`).toBe(false);
    await page.screenshot({ path: `test-results/communities-ar-${vp.name}.png`, fullPage: true });
  }
});
