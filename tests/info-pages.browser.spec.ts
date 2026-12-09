import { expect, test } from '@playwright/test';

const signalUrl = 'https://signal.group/#CjQKIMvzFHGHivU50NRWEL9ll0qYK4_rId2hi58meCPZhSdaEhAEsSszro-gxVxRTJwXWd9i';
const instagramUrl = 'https://www.instagram.com/fed3.ngo/';

test('privacy and contact pages render cleanly in both languages with working controls and links', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  for (const locale of ['ar', 'en'] as const) {
    await page.setViewportSize({ width: 1280, height: 800 });

    const contactRes = await page.goto(`/${locale}/contact/`);
    expect(contactRes?.status()).toBe(200);
    await expect(page.locator('[data-contact-view]')).toBeVisible();
    await expect(page.locator(`header nav a[href="/${locale}/contact/"]`)).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-contact-view] a[href="mailto:Fed3JoR@proton.me"]').first()).toBeVisible();
    await expect(page.locator('[data-copy-email]')).toBeVisible();
    await expect(page.locator(`[data-contact-view] a[href="${signalUrl}"]`)).toBeVisible();
    await expect(page.locator(`[data-contact-view] a[href="${instagramUrl}"]`)).toBeVisible();
    if (locale === 'ar') {
      await page.screenshot({ path: 'test-results/contact-ar-desktop.png', fullPage: true });
    }

    const privacyRes = await page.goto(`/${locale}/privacy/`);
    expect(privacyRes?.status()).toBe(200);
    await expect(page.locator('[data-privacy-view]')).toBeVisible();
    await expect(page.locator(`header nav a[href="/${locale}/privacy/"]`)).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-privacy-view] tbody tr')).toHaveCount(3);

    const optBtn = page.locator('[data-privacy-view] button');
    await expect(optBtn).toBeEnabled();
    await optBtn.click();
    await expect(page.locator('[data-privacy-view] [role="status"]')).toBeVisible();

    await expect(page.locator('[data-privacy-view] a[href="https://vercel.com/legal/privacy-policy"]')).toBeAttached();
    await expect(page.locator('[data-privacy-view] a[href="https://proton.me/mail/privacy-policy"]')).toBeAttached();
    if (locale === 'ar') {
      await page.screenshot({ path: 'test-results/privacy-ar-desktop.png', fullPage: true });
    }
  }

  expect(errors).toEqual([]);
});

test('privacy and contact pages have zero horizontal overflow across mobile, tablet, and landscape', async ({ page }) => {
  const viewports = [
    { name: 'mobile-portrait', width: 390, height: 844 },
    { name: 'mobile-landscape', width: 844, height: 390 },
    { name: 'tablet', width: 768, height: 1024 },
  ] as const;

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    await page.goto('/ar/contact/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `contact overflow ${vp.name}`).toBe(false);
    if (vp.name === 'mobile-portrait') {
      await page.screenshot({ path: 'test-results/contact-ar-mobile.png', fullPage: true });
    }

    await page.goto('/ar/privacy/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), `privacy overflow ${vp.name}`).toBe(false);
    if (vp.name === 'mobile-portrait') {
      await page.screenshot({ path: 'test-results/privacy-ar-mobile.png', fullPage: true });
    }
  }
});
