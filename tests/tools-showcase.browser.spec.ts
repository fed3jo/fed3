import { expect, test } from '@playwright/test';

const labels = {
  ar: { nav: 'أدوات الانتقال', clean: 'نظّف الصورة', chat: 'ابدأ نقل المحادثات', photo: 'افحص صورة', photoTab: /احذف الموقع والبيانات المخفية من صورك/, guide: /انقل محادثتك مع صورها إلى Signal/ },
  en: { nav: 'Transition Tools', clean: 'Clean the photo', chat: 'Start moving chats', photo: 'Check a photo', photoTab: /Remove location and hidden data/, guide: /Move your chat and its photos to Signal/ },
} as const;

for (const locale of ['ar', 'en'] as const) {
  test(`the navbar opens the tools section and each tool opens directly (${locale})`, async ({ page }) => {
    const t = labels[locale];
    await page.goto(`/${locale}/`);
    await page.locator('#main-navigation').getByRole('link', { name: t.nav, exact: true }).click();
    const section = page.locator('#toolkit');
    await expect.poll(() => section.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBeLessThan(140);
    await expect(page.locator('#main-navigation a[href="#toolkit"]')).toHaveAttribute('aria-current', 'location');

    const toggle = section.getByRole('switch', { name: t.clean });
    await expect(section.locator('dl')).toHaveAttribute('aria-hidden', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(section.locator('dl')).toHaveAttribute('aria-hidden', 'true');

    await section.getByRole('link', { name: t.photo }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/toolkit/#photo-cleaner$`));
    await expect(page.getByRole('tab', { name: t.photoTab })).toHaveAttribute('aria-selected', 'true');

    await page.goto(`/${locale}/`);
    await page.locator('#toolkit').getByRole('link', { name: t.chat }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/toolkit/#signal-guide$`));
    await expect(page.getByRole('heading', { name: t.guide })).toBeInViewport();
  });
}

test('the fourth navbar item fits every width without sideways scrolling', async ({ page }) => {
  for (const locale of ['ar', 'en']) for (const width of [360, 390, 820, 1024, 1280, 1842]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${locale}/`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${locale} ${width}`).toBe(true);
    if (width <= 800) continue;
    const overlaps = await page.locator('header').first().evaluate(header => {
      const boxes = [...header.children].filter(el => getComputedStyle(el).display !== 'none').map(el => el.getBoundingClientRect()).sort((a, b) => a.left - b.left);
      return boxes.some((box, i) => box.left < -1 || box.right > innerWidth + 1 || (i > 0 && box.left < boxes[i - 1].right - 1));
    });
    expect(overlaps, `${locale} ${width} header items overlap`).toBe(false);
  }
});
