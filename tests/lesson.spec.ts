import { expect, test } from '@playwright/test';
import { coursePath, lessonPath } from './database';

const HEBREW = lessonPath('python', '3-1');
const ENGLISH = lessonPath('python-en', '2-2');

test('an exercise says whether the answer is right and lets you try again', async ({ page }) => {
  await page.goto(HEBREW);
  const question = page.getByRole('group', { name: /כתבתם פונקציה שמחשבת מחיר/ });
  await question.getByRole('button', { name: /התוכנית תעבוד כרגיל/ }).click();
  await expect(question.getByRole('status')).toHaveText('עוד לא. נסו תשובה אחרת.');
  await question.getByRole('button', { name: /התוכנית תקרוס/ }).click();
  await expect(question.getByRole('status')).toContainText('נכון!');
});

test('code reads left to right inside a Hebrew lesson', async ({ page }) => {
  await page.goto(HEBREW);
  const heading = page.getByRole('heading', { level: 1 });
  expect(await heading.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
  for (const code of [page.locator('pre').first(), page.locator('p code').first()]) {
    expect(await code.evaluate((el) => getComputedStyle(el).direction)).toBe('ltr');
  }
});

test('an English lesson stays left to right in the Hebrew interface', async ({ page }) => {
  await page.goto(ENGLISH);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  const heading = page.getByRole('heading', { level: 1, name: 'Repeating Actions with For Loops' });
  expect(await heading.evaluate((el) => getComputedStyle(el).direction)).toBe('ltr');
});

test('the contents list stays in view while reading', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HEBREW);
  const contents = page.getByRole('navigation', { name: 'בשיעור הזה' });
  await contents.getByRole('link', { name: 'תרגול' }).click();
  await expect(page.getByRole('heading', { name: 'תרגול', exact: true })).toBeInViewport();
  await expect(contents).toBeInViewport();
});

test('the outline marks the current lesson and has no links to unwritten ones', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HEBREW);
  const outline = page.getByRole('navigation', { name: 'תוכן הקורס' });
  await expect(outline.locator('[aria-current=page]')).toHaveText('בניית פונקציות לארגון קוד ושימוש חוזר');
  await expect(outline.getByRole('listitem').getByRole('link')).toHaveCount(1);
  await outline.getByRole('link', { name: 'קורסים' }).click();
  await expect(page.getByRole('heading', { name: 'הקורסים שלכם' })).toBeVisible();
});

test('on a phone the lesson fits and the outline opens from a button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(HEBREW);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const outline = page.getByRole('navigation', { name: 'תוכן הקורס' });
  await expect(outline).toBeHidden();
  await page.getByRole('button', { name: 'תוכן הקורס' }).click();
  await expect(outline).toBeVisible();
});

for (const path of [
  lessonPath('python', '1-1'), // not written yet
  `${coursePath('python')}/lessons/not-an-id`,
  lessonPath('architecture', '2-3').replace(coursePath('architecture'), coursePath('python')), // a lesson from another course
  '/courses/not-an-id/lessons/1',
]) {
  test(`${path} shows the not found page`, async ({ page }) => {
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'לא מצאנו את הדף הזה' })).toBeVisible();
  });
}
