import { expect, test } from '@playwright/test';
import { coursePath, lessonPath } from './database';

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
