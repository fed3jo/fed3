import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inspectImageMetadata } from '../lib/toolkit/exif-cleaner';
import { buildTestZip } from './zip-fixture';

test('Transition Tools renders cleanly in AR & EN with zero network uploads during local processing', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', err => pageErrors.push(err.message));

  const resAr = await page.goto('/ar/toolkit/', { waitUntil: 'networkidle' });
  expect(resAr?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('h1')).toContainText('أدوات الانتقال');

  // Track any outgoing network requests (excluding Next.js static chunk / route prefetches on footer links)
  const outgoingDuringLocalOps: string[] = [];
  page.on('request', req => {
    const url = req.url();
    const isNextPrefetch = req.method() === 'GET' && (url.includes('_rsc=') || url.includes('/_next/static/'));
    const isInMemory = url.startsWith('blob:'); // local previews never leave the tab
    if (!isNextPrefetch && !isInMemory) {
      outgoingDuringLocalOps.push(`${req.method()} ${url}`);
    }
  });

  // Load sample chat
  await page.getByRole('button', { name: 'جرّب بمحادثة تجريبية' }).click();
  await expect(page.locator('article', { hasText: 'أم زيد' }).first()).toBeVisible();

  // Filter via search box
  const searchInput = page.getByLabel('ابحث داخل المحادثة');
  await searchInput.fill('العقبة');
  await expect(page.getByText('معروض 1 من أصل')).toBeVisible();
  await searchInput.fill('');

  // Export encrypted HTML vault
  await page.getByLabel('كلمة سر فك التشفير (4 أحرف على الأقل)').fill('amman-2026');
  const [vaultDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'حمّل الخزنة المشفّرة (.html)' }).click(),
  ]);
  expect(vaultDownload.suggestedFilename()).toContain('-vault.html');
  const vaultPath = await vaultDownload.path();
  expect(vaultPath).toBeTruthy();
  const vaultContent = await readFile(vaultPath!, 'utf8');
  expect(vaultContent).toContain('fed3-vault-envelope');
  expect(vaultContent).not.toContain('جمعة العقبة');

  // The transfer guide: 14 numbered steps, and the command follows the chosen system
  const guide = page.getByRole('region', { name: /انقل محادثتك مع صورها إلى Signal/ });
  await expect(guide.locator('ol > li')).toHaveCount(14);
  await expect(guide.locator('pre')).toContainText('npx.cmd -y tsx@4');
  await guide.getByRole('button', { name: 'ماك ولينكس' }).click();
  await expect(guide.locator('pre')).toHaveText('npx -y tsx@4 scripts/signal-merge/index.ts');

  // The same guide for an iPhone: same number of steps, its own buttons and warning
  await expect(guide.getByRole('button', { name: 'Android', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await guide.getByRole('button', { name: 'iPhone', exact: true }).click();
  await expect(guide.locator('ol > li')).toHaveCount(14);
  await expect(guide).toContainText('لم نجرّب بعد الاستعادة على iPhone حقيقي');
  await expect(guide).toContainText('«تسجيل بدون نقل»');
  await expect(guide.locator('pre')).toHaveText('npx -y tsx@4 scripts/signal-merge/index.ts');

  // Export Signal JSON, kept for backups in the old format
  await page.getByText('نسختك بالصيغة القديمة').click();
  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'حمّل result.json' }).click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toBe('result.json');
  const jsonPath = await jsonDownload.path();
  const parsedJson = JSON.parse(await readFile(jsonPath!, 'utf8'));
  expect(Array.isArray(parsedJson.messages)).toBe(true);
  expect(parsedJson.messages.length).toBeGreaterThanOrEqual(7);

  // Desktop screenshot scrolled cleanly to top
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/toolkit-ar-desktop.png', fullPage: true });

  // Switch to Tool 02 (EXIF Cleaner) and verify detection + lossless removal
  await page.getByRole('tab', { name: /احذف الموقع والبيانات المخفية من صورك/ }).click();
  await page.getByRole('button', { name: 'جرّب بصورة تجريبية فيها GPS' }).click();
  await expect(page.getByText(/31\.9539/).first()).toBeVisible();
  await expect(page.getByText('Fed3SamplePhone · Camera Pro 15')).toBeVisible();

  const [imgDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'احذف البيانات المخفية وحمّل الصورة النظيفة' }).click(),
  ]);
  expect(imgDownload.suggestedFilename()).toContain('-clean.jpg');
  const cleanBytes = await readFile((await imgDownload.path())!);
  const cleanInspection = inspectImageMetadata(cleanBytes);
  expect(cleanInspection.hasExif).toBe(false);
  expect(cleanInspection.hasGps).toBe(false);
  expect(cleanInspection.metadataSegments).toHaveLength(0);

  // Assert ZERO network requests triggered during both local workflows
  expect(outgoingDuringLocalOps).toEqual([]);

  // Responsive overflow checks (320px, 390px, 1440px)
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `Horizontal overflow on width=${width}`).toBeLessThanOrEqual(1);
    if (width === 390) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: 'test-results/toolkit-ar-mobile.png', fullPage: true });
    }
  }

  // English route check
  const resEn = await page.goto('/en/toolkit/', { waitUntil: 'networkidle' });
  expect(resEn?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('h1')).toContainText('Transition Tools');

  // Cross-links from Signal detail page & Alternatives page
  await page.goto('/ar/apps/signal/', { waitUntil: 'networkidle' });
  await expect(page.locator('main a[href*="/ar/toolkit/"]').first()).toBeVisible();

  await page.goto('/ar/alternatives/', { waitUntil: 'networkidle' });
  await expect(page.locator('main a[href="/ar/toolkit/"]').first()).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('WhatsApp export shows every message and its media, including files without an extension', async ({ page }) => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );
  const lines = Array.from({ length: 500 }, (_, i) => `1/31/25, 8:24 PM - ${i % 2 ? 'Sara' : 'Omar'}: message ${i + 1}`);
  lines[299] = '1/31/25, 8:24 PM - Sara: IMG-20250131-WA0001.jpg (file attached)';
  lines[399] = '1/31/25, 8:24 PM - Sara: DOC-20250131-WA0002. (file attached)';
  const zip = buildTestZip([
    { name: 'WhatsApp Chat with Sara.txt', content: new TextEncoder().encode(lines.join(String.fromCharCode(10))), compress: true },
    { name: 'IMG-20250131-WA0001.jpg', content: png, compress: true },
    { name: 'DOC-20250131-WA0002.', content: png, compress: true },
  ]);

  await page.goto('/ar/toolkit/', { waitUntil: 'networkidle' });
  await page.locator('#panel-whatsapp input[type=file]').setInputFiles({
    name: 'WhatsApp Chat with Sara.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(zip),
  });
  await expect(page.getByText('معروض 500 من أصل 500 رسالة')).toBeVisible();
  await expect(page.getByLabel('من أنا في هذه المحادثة؟')).toHaveValue('Omar');

  const feed = page.locator('[data-chat-feed]');
  await expect(async () => {
    await feed.evaluate(el => el.scrollTo(0, el.scrollHeight));
    await expect(feed.getByText('message 500', { exact: true })).toBeVisible({ timeout: 200 });
  }).toPass();
  await expect(feed.locator('article')).toHaveCount(500);

  for (const name of ['IMG-20250131-WA0001.jpg', 'DOC-20250131-WA0002.']) {
    const message = feed.locator('article').nth(name.startsWith('IMG') ? 299 : 399);
    await message.scrollIntoViewIfNeeded();
    const image = message.getByRole('img', { name });
    await expect(image).toBeVisible();
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
  }
});
