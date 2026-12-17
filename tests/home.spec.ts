import { expect, test } from '@playwright/test';
import { coursePath } from './database';

test('a course card opens its course page, wherever you click it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(4);
  const card = page.getByRole('article').filter({ hasText: 'מבוא לאדריכלות' });
  await expect(card.getByRole('link')).toHaveCount(1);
  await card.click({ position: { x: 20, y: 20 } });
  await expect(page).toHaveURL(coursePath('architecture'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('מבוא לאדריכלות: ללמוד לקרוא מבנים וערים');
});

for (const width of [390, 768, 1440, 1920]) {
  test(`all cards are the same size and fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const sizes = await page.getByRole('article').evaluateAll((cards) => cards.map((card) => `${Math.round(card.clientWidth)}x${Math.round(card.clientHeight)}`));
    expect(new Set(sizes).size).toBe(1);
  });
}

test('the subject box stays in view while the cards scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto('/');
  const box = page.getByLabel('מה עוד תרצו ללמוד?');
  await expect(box).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(box).toBeInViewport({ ratio: 1 });
});

test('the home page does not load the goals of the courses', async ({ request }) => {
  const html = await (await request.get('/')).text(); // includes the data behind the page
  expect(html).toContain('פייתון למתחילים');
  expect(html).not.toContain('לכתוב תוכנה קטנה שמנתחת נתונים');
});
