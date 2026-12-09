import { expect, test } from '@playwright/test';

const googleDocUrl = 'https://docs.google.com/document/d/1CqsiVg5j9hzYkPLR7GyGW_tYCFayS0zrEDtq1Sx0PC4/edit';
const instagramUrl = 'https://www.instagram.com/fed3.ngo/';
const signalUrl = 'https://signal.group/#CjQKIMvzFHGHivU50NRWEL9ll0qYK4_rId2hi58meCPZhSdaEhAEsSszro-gxVxRTJwXWd9i';

test('about page acts as a bilingual digital brochure with all core doors and zero errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  for (const locale of ['ar', 'en'] as const) {
    await page.setViewportSize({ width: 1280, height: 800 });
    const response = await page.goto(`/${locale}/about/`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('[data-about-brochure]')).toBeVisible();
    await expect(page.locator('[data-about-brochure] mark').first()).toBeVisible();

    const motion = page.locator('[data-about-motion]');
    await expect(motion).toBeVisible();
    await expect(motion).toHaveAttribute('data-motion-mode', 'sovereign');
    await motion.locator('[data-motion-toggle="lockin"]').click();
    await expect(motion).toHaveAttribute('data-motion-mode', 'lockin');
    await motion.locator('[data-motion-toggle="sovereign"]').click();
    await expect(motion).toHaveAttribute('data-motion-mode', 'sovereign');

    const doors = page.locator('[data-brochure-doors]');
    await expect(doors.locator(`a[href="/${locale}/alternatives/"]`).first()).toBeVisible();
    await expect(doors.locator(`a[href="/${locale}/alternatives/#game"]`)).toBeVisible();

    for (const appId of ['signal', 'brave', 'proton-mail', 'onlyoffice', 'nextcloud']) {
      await expect(doors.locator(`a[href="/${locale}/alternatives/?app=${appId}#comparison"]`)).toBeVisible();
    }

    await expect(doors.locator(`a[href="/${locale}/home-cloud/"]`).first()).toBeVisible();
    await expect(doors.locator(`a[href="${googleDocUrl}"]`)).toBeVisible();
    await expect(doors.locator(`a[href="/${locale}/home-cloud/#cloud-readiness"]`)).toBeVisible();

    await expect(doors.locator(`a[href="/${locale}/communities/"]`).first()).toBeVisible();
    await expect(doors.locator(`a[href="${signalUrl}"]`)).toBeVisible();

    const instaLink = doors.locator(`a[href="${instagramUrl}"]`);
    await expect(instaLink).toBeVisible();
    await expect(instaLink).toHaveAttribute('target', '_blank');
    const rel = await instaLink.getAttribute('rel');
    expect(rel).toContain('noopener');

    await page.screenshot({ path: `test-results/about-${locale}-desktop.png`, fullPage: true });
  }

  expect(errors).toEqual([]);
});

test('about brochure adapts cleanly across portrait, landscape, tablet, and desktop without overflow', async ({ page }) => {
  const viewports = [
    { name: 'desktop', width: 1280, height: 800 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'mobile-portrait', width: 390, height: 844 },
    { name: 'mobile-landscape', width: 844, height: 390 },
  ] as const;

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const response = await page.goto('/ar/about/');
    expect(response?.status()).toBe(200);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `Horizontal overflow at ${vp.name}`).toBe(false);

    if (vp.name === 'mobile-portrait') {
      for (const door of ['alternatives', 'manual', 'communities', 'instagram']) {
        await expect(page.locator(`[data-quick-door="${door}"]`)).toBeInViewport();
      }
    }

    await page.screenshot({ path: `test-results/about-ar-${vp.name}.png`, fullPage: true });
  }
});
