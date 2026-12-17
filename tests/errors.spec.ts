import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { connect } from '../src/db/client';
import { sampleId } from '../src/db/samples/id';
import { lessons } from '../src/db/schema';
import { lessonPath, TEST_DATABASE_URL } from './database';

// A saved lesson without any content can't be read, so its page fails. No other test opens this lesson.
// An error in the root layout is tested in preferences.spec.ts.
const db = connect(TEST_DATABASE_URL);
const LESSON = eq(lessons.id, sampleId('architecture/2-3'));
let content: unknown[] | null = null;
const breakLesson = () => db.update(lessons).set({ content: [] }).where(LESSON);
const repairLesson = () => db.update(lessons).set({ content }).where(LESSON);

test.beforeAll(async () => {
  [{ content }] = await db.select({ content: lessons.content }).from(lessons).where(LESSON);
});
test.beforeEach(async ({ page }) => {
  await breakLesson();
  // Opening a lesson saves that it was started. That isn't needed here, and data.spec.ts counts those rows at the same time.
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
});
test.afterAll(async () => {
  await repairLesson();
  await db.$client.end();
});

test('a lesson that fails shows a friendly page, and trying again works', async ({ page }) => {
  await page.goto(lessonPath('architecture', '2-3'));
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('משהו השתבש');
  await expect(title).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'תוכן הקורס' })).toBeVisible(); // the rest of the course can still be opened
  await expect(page.getByRole('main')).not.toContainText(/error|digest|blocks/i);
  await repairLesson();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'לסיים את השיעור' })).toBeVisible();
  await expect(title).not.toHaveText('משהו השתבש');
  await expect(title).toBeFocused(); // the keyboard continues from the restored page
});

test('the error page fits a phone and leads to Home', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(lessonPath('architecture', '2-3'));
  await expect(page.getByRole('heading', { name: 'משהו השתבש' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('main').getByRole('link', { name: 'לכל הקורסים' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('article')).toHaveCount(4);
});
