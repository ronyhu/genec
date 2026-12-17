import { expect, test, type Page, type Request } from '@playwright/test';
import { and, eq } from 'drizzle-orm';
import { connect } from '../src/db/client';
import { LOCAL_USER_ID } from '../src/db/local-user';
import { sampleId } from '../src/db/samples/id';
import { lessonProgress, users } from '../src/db/schema';
import { coursePath, lessonPath, TEST_DATABASE_URL } from './database';

const COURSE = coursePath('stocks');
const LESSON = lessonPath('stocks', '3-1');

test('opening a lesson and finishing it is remembered everywhere', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const card = page.getByRole('article').filter({ hasText: 'בניית תיק ההשקעות' });

  await page.goto(COURSE);
  await page.getByRole('link', { name: /^לקרוא:/ }).click();
  await expect(page).toHaveURL(LESSON);
  await expect(page.getByRole('button', { name: 'לסיים את השיעור' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  await page.goto(COURSE);
  await expect(page.getByText('עוד לא סיימתם שיעורים')).toBeVisible();
  await page.getByRole('link', { name: /^להמשיך:/ }).click();
  await page.getByRole('button', { name: 'לסיים את השיעור' }).click();
  await expect(page.getByText('השיעור הושלם')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'תוכן הקורס' }).getByText('סיימתם שיעור אחד מתוך 16')).toBeVisible();

  await page.goto('/');
  await expect(card).toContainText('סיימתם שיעור אחד מתוך 16');
  await card.click();
  await expect(page.getByText('סיימתם את כל מה שכתוב עד עכשיו')).toBeVisible();

  await page.goto(LESSON);
  await page.getByRole('button', { name: 'לסמן כלא הושלם' }).click();
  await expect(page.getByRole('button', { name: 'לסיים את השיעור' })).toBeVisible();
});

test('the last answer is still there after a reload', async ({ page }) => {
  await page.goto(LESSON);
  const question = page.getByRole('group', { name: /לדנה יש 150,000/ });
  const answer = question.getByRole('button', { name: /שמירת עיקר הסכום/ });
  await question.getByRole('button', { name: /^60% מניות/ }).click();
  await answer.click();
  await expect(question.getByRole('status')).toContainText('נכון!');
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect(answer).toHaveAttribute('aria-pressed', 'true');
  await expect(question.getByRole('status')).toContainText('נכון!');
});

test('you are told when an answer could not be saved', async ({ page }) => {
  await page.goto(LESSON);
  await page.waitForLoadState('networkidle');
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  const question = page.getByRole('group', { name: /אורי בן 28/ });
  await question.getByRole('button', { name: /להפחית את משקל/ }).click();
  await expect(question.getByRole('alert')).toHaveText('לא הצלחנו לשמור את התשובה. לחצו עליה שוב.');
});

test('you are told when finishing a lesson, or undoing it, could not be saved', async ({ page }) => {
  const failSaving = () => page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  const finish = page.getByRole('button', { name: 'לסיים את השיעור' });
  const undo = page.getByRole('button', { name: 'לסמן כלא הושלם' });
  const problem = page.getByRole('alert').filter({ hasText: 'לא הצלחנו לשמור את השינוי' });
  await page.goto(LESSON);
  await page.waitForLoadState('networkidle');

  await failSaving();
  await finish.click();
  await expect(problem).toBeVisible();
  await expect(finish).toBeVisible(); // the lesson stays, still unfinished
  await page.unrouteAll();
  await finish.click();
  await expect(page.getByText('השיעור הושלם')).toBeVisible();
  await expect(problem).toHaveCount(0);

  await failSaving();
  await undo.click();
  await expect(problem).toBeVisible();
  await expect(page.getByText('השיעור הושלם')).toBeVisible();
  await page.unrouteAll();
  await undo.click();
  await expect(finish).toBeVisible();
  await expect(problem).toHaveCount(0);
});

test.describe('feedback on a lesson', () => {
  const db = connect(TEST_DATABASE_URL);
  const lessonId = sampleId('stocks/3-1');
  const ROW = and(eq(lessonProgress.userId, LOCAL_USER_ID), eq(lessonProgress.lessonId, lessonId));
  const read = async () => (await db.select().from(lessonProgress).where(ROW))[0];
  const saved = async () => (await read()).feedback;
  const question = (page: Page) => page.getByRole('group', { name: 'איך היה השיעור?' });
  const option = (page: Page, name: string) => question(page).getByRole('button', { name, exact: true });
  const pressed = (page: Page) => question(page).getByRole('button', { pressed: true });

  // Each test starts with a finished lesson and no feedback.
  test.beforeEach(async () => {
    const start = { completedAt: new Date(), feedback: null };
    await db.insert(lessonProgress).values({ userId: LOCAL_USER_ID, lessonId, ...start }).onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: start });
  });
  test.afterAll(async () => {
    await db.update(lessonProgress).set({ completedAt: null, feedback: null }).where(ROW);
    await db.$client.end();
  });

  test('the question appears once the lesson is finished, right after the button', async ({ page }) => {
    await db.update(lessonProgress).set({ completedAt: null }).where(ROW);
    await page.goto(LESSON);
    const finish = page.getByRole('button', { name: 'לסיים את השיעור' });
    await expect(finish).toBeVisible();
    await expect(question(page)).toHaveCount(0);
    await finish.focus();
    await page.keyboard.press('Enter');
    await expect(question(page).getByRole('button')).toHaveText(['קל מדי', 'בדיוק מתאים', 'קשה מדי', 'לא ברור']);
    await expect(page.getByRole('button', { name: 'לסמן כלא הושלם' })).toBeFocused(); // the same button, so the keyboard stays in place
    await page.keyboard.press('Tab');
    await expect(option(page, 'קל מדי')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(option(page, 'קל מדי')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(saved).toBe('too_easy');
    await expect(option(page, 'קל מדי')).toBeFocused();
  });

  test('a choice is remembered, and can be changed and cleared', async ({ page }) => {
    const before = await read();
    await page.goto(LESSON);
    await option(page, 'קשה מדי').click();
    await expect.poll(saved).toBe('too_hard');
    await page.reload();
    await expect(pressed(page)).toHaveText(['קשה מדי']);

    await option(page, 'בדיוק מתאים').click();
    await expect(pressed(page)).toHaveText(['בדיוק מתאים']);
    await expect.poll(saved).toBe('just_right');
    const after = await read();
    expect([after.startedAt, after.completedAt]).toEqual([before.startedAt, before.completedAt]);

    await page.getByRole('button', { name: 'לסמן כלא הושלם' }).click();
    await expect(question(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'לסיים את השיעור' }).click();
    await expect(pressed(page)).toHaveText(['בדיוק מתאים']); // reopening the lesson keeps it

    await option(page, 'בדיוק מתאים').click();
    await expect(pressed(page)).toHaveCount(0);
    await expect.poll(saved).toBeNull();
    await page.reload();
    await expect(question(page)).toBeVisible();
    await expect(pressed(page)).toHaveCount(0);
  });

  // Clicks two options while the first save is held back. `fail` makes the second save fail.
  const clickTwice = async (page: Page, { fail = false } = {}) => {
    await page.goto(LESSON);
    await page.waitForLoadState('networkidle'); // opening the lesson is saved too, and shouldn't be counted
    let sent = 0;
    let ended = 0;
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    const isSave = (request: Request) => request.method() === 'POST';
    page.on('requestfinished', (request) => { if (isSave(request)) ended++; });
    page.on('requestfailed', (request) => { if (isSave(request)) ended++; });
    await page.route('**/*', async (route) => {
      if (!isSave(route.request())) return route.continue();
      const number = ++sent;
      if (number === 1) await held;
      return fail && number === 2 ? route.abort() : route.continue();
    });
    await option(page, 'קל מדי').click();
    await expect.poll(() => sent).toBe(1);
    await option(page, 'לא ברור').click();
    await expect(pressed(page)).toHaveText(['לא ברור']);
    await page.waitForTimeout(500); // enough for a second request to arrive, if it didn't wait for the first
    expect(sent).toBe(1);
    // Marks the first option if it's ever shown as chosen again.
    await option(page, 'קל מדי').evaluate((button) => new MutationObserver(() => button.setAttribute('data-changed', '')).observe(button, { attributeFilter: ['aria-pressed'] }));
    release();
    await expect.poll(() => ended).toBe(2);
    expect(sent).toBe(2);
  };

  test('after two quick clicks, the last choice is saved', async ({ page }) => {
    await clickTwice(page);
    await expect.poll(saved).toBe('unclear');
    await expect(pressed(page)).toHaveText(['לא ברור']);
    await expect(option(page, 'לא ברור')).toBeFocused();
    await page.waitForTimeout(500); // the page is updated a moment after the response
    await expect(option(page, 'קל מדי')).not.toHaveAttribute('data-changed'); // the older choice never came back
    await page.unrouteAll();
    await page.reload();
    await expect(pressed(page)).toHaveText(['לא ברור']);
  });

  test('when only the second of two quick clicks fails, the first choice stays', async ({ page }) => {
    await clickTwice(page, { fail: true });
    await expect(question(page).getByRole('alert')).toBeVisible();
    await expect(pressed(page)).toHaveText(['קל מדי']);
    await expect(option(page, 'לא ברור')).toBeFocused();
    expect(await saved()).toBe('too_easy');
    await page.unrouteAll();
    await page.reload();
    await expect(pressed(page)).toHaveText(['קל מדי']);
  });

  test('a newer choice from another tab appears when the page is updated', async ({ page, context }) => {
    await db.update(lessonProgress).set({ feedback: 'too_easy' }).where(ROW);
    const other = await context.newPage();
    await page.goto(LESSON);
    await other.goto(LESSON);
    await expect(pressed(page)).toHaveText(['קל מדי']);
    await option(other, 'קשה מדי').click();
    await expect.poll(saved).toBe('too_hard');
    // Saving an answer updates the first tab, without loading it again.
    await page.getByRole('group', { name: /אורי בן 28/ }).getByRole('button', { name: /להפחית את משקל/ }).click();
    await expect(pressed(page)).toHaveText(['קשה מדי']);
    expect(await saved()).toBe('too_hard');
  });

  test('you are told when a choice could not be saved, and the earlier one stays', async ({ page }) => {
    await page.goto(LESSON);
    await option(page, 'קל מדי').click();
    await expect.poll(saved).toBe('too_easy');
    await page.waitForLoadState('networkidle');
    await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
    await option(page, 'קשה מדי').click();
    await expect(question(page).getByRole('alert')).toHaveText('לא הצלחנו לשמור את השינוי. נסו שוב בעוד רגע.');
    await expect(pressed(page)).toHaveText(['קל מדי']);
    expect(await saved()).toBe('too_easy');
    await page.unrouteAll();
    await option(page, 'קשה מדי').click();
    await expect.poll(saved).toBe('too_hard');
    await expect(question(page).getByRole('alert')).toHaveCount(0);
  });

  test('the question is in English too, and fits a phone', async ({ page }) => {
    await db.update(users).set({ locale: 'en' });
    try {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto(LESSON);
      const group = page.getByRole('group', { name: 'How was this lesson?' });
      await expect(group.getByRole('button')).toHaveText(['Too easy', 'Just right', 'Too hard', 'Unclear']);
      // The panel hides what sticks out of it, so the buttons themselves are measured.
      for (const button of await group.getByRole('button').all()) {
        const box = (await button.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
      }
    } finally {
      await db.update(users).set({ locale: 'he' });
    }
  });
});
