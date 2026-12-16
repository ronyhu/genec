import { expect, test } from '@playwright/test';
import { coursePath, lessonPath } from './database';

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
