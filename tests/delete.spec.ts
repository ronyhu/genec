import { expect, test, type Page } from '@playwright/test';
import { eq, inArray, ne } from 'drizzle-orm';
import { connect } from '../src/db/client';
import { LOCAL_USER_ID } from '../src/db/local-user';
import { courseAnswers, courses, exerciseAttempts, exercises, generationJobs, lessonProgress, lessons, modules, users } from '../src/db/schema';
import { TEST_DATABASE_URL } from './database';

// Every test deletes a course of its own. The sample courses stay for the other tests.
const db = connect(TEST_DATABASE_URL);
const added: string[] = [];
test.afterAll(async () => {
  if (added.length) await db.delete(courses).where(inArray(courses.id, added));
  await db.$client.end();
});

const addCourse = async (title: string, values: Partial<typeof courses.$inferInsert> = {}) => {
  const [course] = await db.insert(courses).values({ userId: LOCAL_USER_ID, title, subject: title, language: 'he', ...values }).returning();
  added.push(course.id);
  return course.id;
};
const addDraft = (title: string) => addCourse(title, { status: 'onboarding' });
const exists = async (id: string) => (await db.$count(courses, eq(courses.id, id))) === 1;

// By tag and not by role, because the page behind an open dialog is hidden from screen readers.
const card = (page: Page, title: string) => page.locator('article').filter({ hasText: title });
const more = (page: Page, title: string) => card(page, title).getByRole('button', { name: 'פעולות נוספות' });
const dialog = (page: Page) => page.getByRole('dialog');
const ask = async (page: Page, title: string) => {
  await more(page, title).click();
  await card(page, title).getByRole('button', { name: 'מחיקת הקורס' }).click();
  await expect(dialog(page)).toContainText(title);
};
const confirm = (page: Page) => dialog(page).getByRole('button', { name: 'למחוק', exact: true }).click();

test('the menu does not open the course, and keeping the course changes nothing', async ({ page }) => {
  const id = await addCourse('קורס להשאיר');
  await page.goto('/');
  await ask(page, 'קורס להשאיר');
  await expect(page).toHaveURL('/');
  await expect(dialog(page)).toContainText('כל השיעורים, ההתקדמות והתשובות שלכם יימחקו');
  await dialog(page).getByRole('button', { name: 'להשאיר' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(more(page, 'קורס להשאיר')).toBeFocused();
  expect(await exists(id)).toBe(true);
  await card(page, 'קורס להשאיר').click({ position: { x: 20, y: 20 } }); // the rest of the card still opens it
  await expect(page).toHaveURL(`/courses/${id}`);
});

test('deleting a course removes its card and everything below it', async ({ page }) => {
  const id = await addCourse('קורס למחיקה');
  const other = await addCourse('קורס שכן');
  const [module] = await db.insert(modules).values({ courseId: id, position: 1, title: 'M', reason: 'R' }).returning();
  const [lesson] = await db.insert(lessons).values({ moduleId: module.id, position: 1, title: 'L', description: 'D' }).returning();
  const [exercise] = await db.insert(exercises).values({ lessonId: lesson.id, position: 1, type: 'choice', content: {} }).returning();
  await db.insert(lessonProgress).values({ userId: LOCAL_USER_ID, lessonId: lesson.id });
  await db.insert(exerciseAttempts).values({ userId: LOCAL_USER_ID, exerciseId: exercise.id, answer: 1, correct: true });
  await page.goto('/');
  await ask(page, 'קורס למחיקה');
  await confirm(page);
  await expect(card(page, 'קורס למחיקה')).toHaveCount(0);
  await expect(dialog(page)).toBeHidden();
  await expect(card(page, 'קורס שכן')).toBeVisible();
  await expect(page.getByText(/הקורס .?קורס למחיקה.? נמחק/)).toBeFocused(); // a screen reader says what happened
  expect(await exists(id)).toBe(false);
  expect(await exists(other)).toBe(true);
  expect(await db.$count(lessons, eq(lessons.id, lesson.id))).toBe(0);
  expect(await db.$count(lessonProgress, eq(lessonProgress.lessonId, lesson.id))).toBe(0);
  expect(await db.$count(exerciseAttempts, eq(exerciseAttempts.exerciseId, exercise.id))).toBe(0);
});

test('a course can be deleted with the keyboard alone', async ({ page }) => {
  const id = await addCourse('קורס במקלדת');
  await page.goto('/');
  await card(page, 'קורס במקלדת').getByRole('link').focus();
  await page.keyboard.press('Tab');
  await expect(more(page, 'קורס במקלדת')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(card(page, 'קורס במקלדת').getByRole('button', { name: 'מחיקת הקורס' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByRole('button', { name: 'להשאיר' })).toBeFocused(); // Enter twice doesn't delete
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(more(page, 'קורס במקלדת')).toBeFocused();
  expect(await exists(id)).toBe(true);
  await ask(page, 'קורס במקלדת');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(card(page, 'קורס במקלדת')).toHaveCount(0);
  expect(await exists(id)).toBe(false);
});

test('an unfinished course can be deleted, also while its syllabus is being written', async ({ page }) => {
  const answers = await addDraft('טיוטה עם תשובות');
  await db.insert(courseAnswers).values({ courseId: answers, question: 'goal', selected: [], text: 'G' });
  const building = await addDraft('טיוטה בבנייה');
  await db.insert(generationJobs).values({ courseId: building, kind: 'syllabus', status: 'running', stage: 'writing', tries: 1 });
  await page.goto('/');
  await ask(page, 'טיוטה עם תשובות');
  await expect(dialog(page)).not.toContainText('תוכנית הלימודים');
  await confirm(page);
  await expect(card(page, 'טיוטה עם תשובות')).toHaveCount(0);
  await ask(page, 'טיוטה בבנייה');
  await expect(dialog(page)).toContainText('התשובות שלכם ותוכנית הלימודים יימחקו');
  await confirm(page);
  await expect(card(page, 'טיוטה בבנייה')).toHaveCount(0);
  expect(await exists(answers)).toBe(false);
  expect(await exists(building)).toBe(false);
  expect(await db.$count(generationJobs, eq(generationJobs.courseId, building))).toBe(0);
});

test('an unfinished course that was approved in the meantime is kept', async ({ page }) => {
  const id = await addDraft('טיוטה שאושרה');
  await page.goto('/');
  await ask(page, 'טיוטה שאושרה');
  await db.update(courses).set({ status: 'active' }).where(eq(courses.id, id));
  await confirm(page);
  await expect(dialog(page)).toContainText('הקורס אושר בינתיים');
  await expect(dialog(page).getByRole('button', { name: 'למחוק', exact: true })).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'סגירה' }).click();
  await expect(card(page, 'טיוטה שאושרה').getByRole('link')).toHaveAttribute('href', `/courses/${id}`);
  expect(await exists(id)).toBe(true);
});

test('a course that another tab already deleted counts as deleted', async ({ page }) => {
  const id = await addCourse('קורס שנעלם');
  await page.goto('/');
  await ask(page, 'קורס שנעלם');
  await db.delete(courses).where(eq(courses.id, id));
  await confirm(page);
  await expect(dialog(page)).toBeHidden();
  await expect(card(page, 'קורס שנעלם')).toHaveCount(0);
});

test('a course of someone else is never deleted', async ({ page }) => {
  const id = await addCourse('קורס של אחרים');
  await page.goto('/');
  await ask(page, 'קורס של אחרים');
  const [other] = await db.insert(users).values({}).returning();
  await db.update(courses).set({ userId: other.id }).where(eq(courses.id, id));
  await confirm(page);
  await expect(dialog(page)).toBeHidden();
  expect(await exists(id)).toBe(true);
  await db.delete(users).where(eq(users.id, other.id)); // and the course with it
});

test('when deleting fails, the dialog says so and the course stays', async ({ page }) => {
  const id = await addCourse('קורס עקשן');
  await page.goto('/');
  await ask(page, 'קורס עקשן');
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await confirm(page);
  await expect(dialog(page).getByRole('alert')).toHaveText('לא הצלחנו למחוק את הקורס. נסו שוב.');
  await expect(card(page, 'קורס עקשן')).toHaveCount(1);
  expect(await exists(id)).toBe(true);
  await page.unroute('**/*');
  await confirm(page);
  await expect(card(page, 'קורס עקשן')).toHaveCount(0);
});

test('after the last course, the empty home is back', async ({ page }) => {
  await addCourse('הקורס האחרון');
  // The other courses move to someone else for a moment.
  const [other] = await db.insert(users).values({}).returning();
  await db.update(courses).set({ userId: other.id }).where(ne(courses.title, 'הקורס האחרון'));
  try {
    await page.goto('/');
    await ask(page, 'הקורס האחרון');
    await confirm(page);
    await expect(page.getByText('עדיין אין לכם קורסים.')).toBeVisible();
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByLabel('נושא הקורס')).toBeEditable();
  } finally {
    await db.update(courses).set({ userId: LOCAL_USER_ID }).where(eq(courses.userId, other.id));
    await db.delete(users).where(eq(users.id, other.id));
  }
});

for (const locale of ['he', 'en'] as const) {
  test(`the menu opens next to its button on a phone, in ${locale}`, async ({ page }) => {
    const titles = ['קורס בעברית', 'Course in English'];
    await addCourse(titles[0]);
    await addCourse(titles[1], { language: 'en' });
    await db.update(users).set({ locale }).where(eq(users.id, LOCAL_USER_ID));
    try {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto('/');
      for (const title of titles) {
        const button = card(page, title).getByRole('button').first();
        await button.click();
        const item = card(page, title).getByRole('button', { name: locale === 'he' ? 'מחיקת הקורס' : 'Delete course' });
        await expect(item).toBeInViewport({ ratio: 1 });
        const [from, to] = [(await button.boundingBox())!, (await item.boundingBox())!];
        const gap = Math.max(to.y - (from.y + from.height), from.y - (to.y + to.height)); // below the button, or above it near the bottom
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThan(16);
        expect(to.x).toBeLessThan(from.x + from.width);
        expect(to.x + to.width).toBeGreaterThan(from.x);
        await page.keyboard.press('Escape');
        await expect(item).toBeHidden();
      }
      await card(page, titles[1]).getByRole('button').first().click();
      await card(page, titles[1]).getByRole('button', { name: /מחיקת הקורס|Delete course/ }).click();
      const box = (await dialog(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    } finally {
      await db.update(users).set({ locale: 'he' }).where(eq(users.id, LOCAL_USER_ID));
    }
  });
}
