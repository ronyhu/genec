import { expect, test } from '@playwright/test';
import { sql } from 'drizzle-orm';
import { connect } from '../src/db/client';
import { users } from '../src/db/schema';
import { TEST_DATABASE_URL } from './database';

// These tests run before any course exists. Each one starts from the default settings.
const db = connect(TEST_DATABASE_URL);
test.beforeEach(() => db.update(users).set({ locale: 'he', theme: 'light' }));
test.afterAll(async () => {
  await db.update(users).set({ locale: 'he', theme: 'light' });
  await db.$client.end();
});

test('starts in Hebrew, right to left, in light mode', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'he');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('heading', { name: 'מה תרצו ללמוד?' })).toBeVisible();
});

test('language and theme change and stay after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'הגדרות' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'What would you like to learn?' })).toBeVisible();
});

test('a course needs a subject', async ({ page }) => {
  await page.goto('/');
  const start = page.getByRole('button', { name: 'להתחיל' });
  await expect(start).toBeDisabled();
  await page.getByRole('button', { name: 'פייתון' }).click();
  await expect(page.getByLabel('נושא הקורס')).toHaveValue('פייתון');
  await expect(start).toBeEnabled();
});

for (const width of [390, 768, 1360]) {
  test(`the page and settings fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'הגדרות' }).click();
    const box = (await page.getByRole('dialog').boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
}

test('the subject box sits at the bottom of the window', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByText('עדיין אין לכם קורסים.')).toBeVisible();
  const box = (await page.getByLabel('נושא הקורס').boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(840);
  expect(box.y + box.height).toBeLessThanOrEqual(900);
});

// A language without texts makes the root layout fail, like a database that isn't running, but without stopping it.
// In this file because it breaks every page, and nothing else runs at the same time.
const breakEveryPage = () => db.update(users).set({ locale: sql`'xx'` });

test('when nothing can be loaded, the error page is in Hebrew and trying again works', async ({ page }) => {
  await breakEveryPage();
  await page.goto('/');
  const title = page.getByRole('heading', { name: 'משהו השתבש' });
  await expect(title).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('link', { name: 'לכל הקורסים' })).toHaveAttribute('href', '/');
  await page.getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(title).toBeFocused(); // still broken, so it stays
  await db.update(users).set({ locale: 'en', theme: 'dark' });
  await page.getByRole('button', { name: 'לנסות שוב' }).click();
  await expect(page.getByRole('heading', { name: 'What would you like to learn?' })).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('an error on an open page keeps its language and theme', async ({ page }) => {
  await db.update(users).set({ locale: 'en', theme: 'dark' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await breakEveryPage();
  await page.getByRole('button', { name: 'Light' }).click(); // loads the whole page again, with the layout
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
