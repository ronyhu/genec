import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { connect } from '../src/db/client';
import { LOCAL_USER_ID } from '../src/db/local-user';
import { sampleId } from '../src/db/samples/id';
import { courses, exerciseAttempts, exercises, lessonProgress, lessons, modules, projects, sources, users } from '../src/db/schema';
import { coursePath, TEST_DATABASE_URL } from './database';

test('deleting a course deletes everything that belongs to it', async () => {
  const db = connect(TEST_DATABASE_URL);
  const tables = [courses, modules, lessons, exercises, sources, projects, lessonProgress, exerciseAttempts];
  // Runs inside a transaction that is undone, so the other tests don't see it.
  await db.transaction(async (tx) => {
    const count = async () => {
      const counts: number[] = [];
      for (const table of tables) counts.push(await tx.$count(table));
      return counts;
    };
    const before = await count();
    const [course] = await tx.insert(courses).values({ userId: LOCAL_USER_ID, title: 'T', subject: 'S', language: 'en' }).returning();
    const [module] = await tx.insert(modules).values({ courseId: course.id, position: 1, title: 'M', reason: 'R' }).returning();
    const [lesson] = await tx.insert(lessons).values({ moduleId: module.id, position: 1, title: 'L', description: 'D' }).returning();
    const [exercise] = await tx.insert(exercises).values({ lessonId: lesson.id, position: 1, type: 'choice', content: {} }).returning();
    await tx.insert(sources).values({ lessonId: lesson.id, position: 1, title: 'S', url: 'https://example.com', language: 'en', reason: 'R' });
    await tx.insert(projects).values({ courseId: course.id, title: 'P', brief: 'B' });
    await tx.insert(lessonProgress).values({ userId: LOCAL_USER_ID, lessonId: lesson.id });
    await tx.insert(exerciseAttempts).values({ userId: LOCAL_USER_ID, exerciseId: exercise.id, answer: 1, correct: true });
    expect(await count()).toEqual(before.map((n) => n + 1));
    await tx.delete(courses).where(eq(courses.id, course.id));
    expect(await count()).toEqual(before);
    tx.rollback();
  }).catch((error) => {
    if (error.constructor.name !== 'TransactionRollbackError') throw error;
  });
  await db.$client.end();
});

// The page stops at getCourse, so this doesn't test the check in getCourseGoal, which can't run outside a request.
// In this file because the test above counts the courses, and tests in one file don't overlap.
test('the page of a course that belongs to someone else is not found', async ({ page }) => {
  const db = connect(TEST_DATABASE_URL);
  const id = sampleId('someone-else');
  const [other] = await db.insert(users).values({}).returning();
  try {
    await db.insert(courses).values({ id, userId: other.id, title: 'קורס פרטי', subject: 'S', goal: 'מטרה פרטית', language: 'he' });
    expect((await page.goto(coursePath('someone-else')))?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'לא מצאנו את הדף הזה' })).toBeVisible();
    expect(await page.content()).not.toContain('מטרה פרטית'); // nothing of it reaches the browser
  } finally {
    await db.delete(users).where(eq(users.id, other.id)); // deletes the course too
    await db.$client.end();
  }
});
