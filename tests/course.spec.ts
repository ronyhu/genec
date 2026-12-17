import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { MAX_TEXT } from '../src/core/onboarding';
import { connect } from '../src/db/client';
import { sampleId } from '../src/db/samples/id';
import { courses } from '../src/db/schema';
import { coursePath, lessonPath, TEST_DATABASE_URL } from './database';

const COURSE = coursePath('python');

test('the module you can read in starts open, and others open with a click', async ({ page }) => {
  await page.goto(COURSE);
  const ready = page.getByRole('link', { name: 'בניית פונקציות לארגון קוד ושימוש חוזר', exact: true });
  const planned = page.getByText('שמירת מידע במשתנים וסוגי נתונים בסיסיים');
  await expect(ready).toBeVisible();
  await expect(planned).toBeHidden();
  await page.getByText('1. צעדים ראשונים בכתיבת קוד').click();
  await expect(planned).toBeVisible();
  await expect(page.getByRole('link', { name: 'שמירת מידע במשתנים' })).toHaveCount(0);
});

test('you can go from the course to a lesson and back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(COURSE);
  await page.getByRole('link', { name: /^(לקרוא|להמשיך):/ }).click();
  await expect(page).toHaveURL(lessonPath('python', '3-1'));
  await page.getByRole('link', { name: 'פייתון למתחילים: מצעדים ראשונים ועד ניתוח נתונים' }).click();
  await expect(page).toHaveURL(COURSE);
  await expect(page.getByText('רשות, מומלץ מאוד')).toBeVisible();
});

for (const width of [390, 768, 1440]) {
  test(`the course page fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(COURSE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test('a course that does not exist shows the not found page', async ({ page }) => {
  for (const path of ['/courses/not-an-id', coursePath('missing')]) {
    expect((await page.goto(path))?.status()).toBe(404);
  }
});

test('the course page shows the goal, and nothing when there is none', async ({ page }) => {
  await page.goto(COURSE);
  await expect(page.getByText('המטרה שלכם')).toBeVisible();
  await expect(page.getByText('לכתוב תוכנה קטנה שמנתחת נתונים', { exact: true })).toBeVisible();
  await page.goto(coursePath('architecture'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('המטרה שלכם')).toHaveCount(0);
});

test('a long goal in the other direction fits a phone', async ({ page }) => {
  // Changes only the goal of a sample, so tests that count courses aren't affected.
  const db = connect(TEST_DATABASE_URL);
  const saveGoal = (goal: string) => db.update(courses).set({ goal }).where(eq(courses.id, sampleId('python-en')));
  const [{ goal: original }] = await db.select({ goal: courses.goal }).from(courses).where(eq(courses.id, sampleId('python-en')));
  const goal = `לנתח נתונים עם Python (pandas) ${'ארוך'.repeat(20)} ${'ועוד מילים '.repeat(MAX_TEXT)}`.slice(0, MAX_TEXT).trim();
  try {
    await saveGoal(goal);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(coursePath('python-en'));
    const text = page.getByText(goal, { exact: true });
    await expect(text).toBeVisible();
    await expect(text).toHaveCSS('direction', 'rtl');
    // The panel hides what sticks out of it, so the text itself is measured too.
    const box = (await text.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(await text.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  } finally {
    await saveGoal(original!);
    await db.$client.end();
  }
});
