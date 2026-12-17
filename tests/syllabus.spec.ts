import { expect, test, type Page } from '@playwright/test';

const next = (page: Page) => page.getByRole('button', { name: 'להמשיך', exact: true }).click();
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const reachSummary = async (page: Page, subject: string, goal = '') => {
  await page.goto('/');
  await page.getByLabel('מה עוד תרצו ללמוד?').fill(subject);
  await page.getByRole('button', { name: 'להתחיל' }).click();
  if (goal) {
    await page.getByLabel('המטרה שלכם').fill(goal);
    await next(page);
  } else await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  for (const [question, option] of [
    ['לאיזו רמה תרצו להגיע?', 'יכולת מעשית'],
    ['כמה זמן תרצו להקדיש בשבוע?', 'עד שעתיים'],
    ['איך נוח לכם ללמוד?', 'תרגול'],
    ['באיזו שפה יהיה הקורס?', 'עברית'],
    ['מה כבר עשיתם?', 'קניתם מניה'],
    ['מה הכי מעניין אתכם?', 'קצת מהכול'],
  ]) {
    await expect(title(page)).toHaveText(question);
    await page.getByRole('main').getByText(option, { exact: true }).click();
    await next(page);
  }
  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
};
const build = async (page: Page, subject: string, goal?: string) => {
  await reachSummary(page, subject, goal);
  await page.getByRole('button', { name: 'לבנות תוכנית לימודים' }).click();
  await expect(title(page)).toHaveText(`קורס ${subject}`, { timeout: 20_000 });
};
const lessons = (page: Page) => page.getByRole('main').getByRole('heading', { level: 3 });
const undo = (page: Page) => page.getByRole('button', { name: 'לבטל שינוי אחרון' });

test('a syllabus is built in the background, shaped and approved', async ({ page }) => {
  await build(page, 'קרמיקה');
  await expect(lessons(page)).toHaveText(['שיעור א', 'שיעור ב', 'שיעור ג', 'שיעור ד']);
  await expect(undo(page)).toBeDisabled();

  await page.getByRole('button', { name: 'להזיז למטה: שיעור ב' }).click(); // into the next module
  await expect(page.getByRole('region', { name: 'מעשה' }).getByRole('heading', { level: 3 })).toHaveText(['שיעור ב', 'שיעור ג', 'שיעור ד']);
  await expect(page.getByRole('button', { name: 'להזיז למטה: שיעור ב' })).toBeFocused();
  await page.getByRole('button', { name: 'להסיר: שיעור ג' }).click();
  await expect(lessons(page)).toHaveText(['שיעור א', 'שיעור ב', 'שיעור ד']);
  await undo(page).click();
  await expect(lessons(page)).toHaveText(['שיעור א', 'שיעור ב', 'שיעור ג', 'שיעור ד']);
  await page.getByRole('button', { name: 'כבר יודעים: שיעור ד' }).click();
  await expect(page.getByText('3 שיעורים ופרויקט מסכם')).toBeVisible();
  await page.getByRole('button', { name: 'להעמיק: שיעור א' }).click();
  await page.getByLabel('שיעור חדש במודול').first().fill('זיגוג');
  await page.getByRole('button', { name: 'להוסיף שיעור' }).first().click();
  await expect(lessons(page)).toHaveText(['שיעור א', 'זיגוג', 'שיעור ב', 'שיעור ג', 'שיעור ד']);

  await page.reload(); // everything was saved
  await expect(lessons(page)).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'להעמיק: שיעור א' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'לאשר וליצור את הקורס' }).click();
  await expect(page).toHaveURL(/\/courses\//);
  await expect(title(page)).toHaveText('קורס קרמיקה');
  await expect(page.getByText('השיעורים עוד לא נכתבו')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('זיגוג');
  await expect(page.getByRole('main')).not.toContainText('שיעור ד');
  await page.goto('/');
  await expect(page.getByRole('article').filter({ hasText: 'קורס קרמיקה' })).toBeVisible();
});

test('AI changes the syllabus on request, marks the change, and it can be undone', async ({ page }) => {
  await build(page, 'נגרות');
  await page.getByRole('button', { name: 'להעמיק: שיעור ב' }).click();
  await page.getByLabel('מה לשנות').fill('להוסיף תרגול');
  await page.getByRole('button', { name: 'לעדכן את התוכנית' }).click();
  await expect(page.getByText('הוספנו שיעור תרגול.')).toBeVisible({ timeout: 20_000 });
  await expect(lessons(page).filter({ hasText: 'השתנה' })).toHaveText([/תרגול/]);
  await expect(page.getByRole('button', { name: 'להעמיק: שיעור ב' })).toHaveAttribute('aria-pressed', 'true'); // choices are kept
  await undo(page).click();
  await expect(title(page)).toHaveText('קורס נגרות');
  await expect(lessons(page)).toHaveCount(4);
});

test('harmful or unrelated text never enters the syllabus', async ({ page }) => {
  await build(page, 'כתיבת מכתבים');
  const lesson = page.getByLabel('שיעור חדש במודול').first();
  const add = page.getByRole('button', { name: 'להוסיף שיעור' }).first();
  await lesson.fill('להעליב את השכנים');
  await add.click();
  await expect(page.getByText('Genec בונה רק קורסים')).toBeVisible();
  await expect(lesson).toHaveValue('להעליב את השכנים'); // still there to fix
  await lesson.fill('שיר על חתולים');
  await add.click();
  await expect(page.getByText('נראה שזה לא קשור לקורס')).toBeVisible();
  await page.getByLabel('מה לשנות').fill('ללמד איך להעליב');
  await page.getByRole('button', { name: 'לעדכן את התוכנית' }).click();
  await expect(page.getByText('Genec בונה רק קורסים')).toBeVisible();
  await page.reload();
  await expect(lessons(page)).toHaveCount(4);
});

test('a syllabus that drifts into something harmful is never shown', async ({ page }) => {
  await reachSummary(page, 'סטייה');
  await page.getByRole('button', { name: 'לבנות תוכנית לימודים' }).click();
  await expect(title(page)).toHaveText('לא הצלחנו לבנות את התוכנית', { timeout: 20_000 });
  await expect(page.getByText('Genec בונה רק קורסים')).toBeVisible();
  await expect(page.getByRole('button', { name: 'להמשיך עם מודל פשוט יותר' })).toHaveCount(0);
  await page.getByRole('link', { name: 'חזרה לתשובות' }).click();
  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
});

test('at the daily limit, trying again waits for the reset', async ({ page }) => {
  await reachSummary(page, 'עומס');
  await page.getByRole('button', { name: 'לבנות תוכנית לימודים' }).click();
  await expect(page.getByText(/הגענו למכסה היומית.*החל מ-.*\d\d:00/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeDisabled();
  await page.goto('/');
  await expect(page.getByRole('article').filter({ hasText: 'עומס' })).toContainText('תוכנית הלימודים לא נבנתה');
  await page.getByRole('article').filter({ hasText: 'עומס' }).click();
  await page.getByRole('button', { name: 'להמשיך עם מודל פשוט יותר' }).click(); // only when the learner chooses it
  await expect(title(page)).toHaveText('קורס עומס', { timeout: 20_000 });
});

test('changing an answer cancels a syllabus that is being built, and it can be built again', async ({ page }) => {
  await build(page, 'רקמה');
  await page.getByRole('navigation', { name: 'שלבי ההכנה' }).getByRole('link', { name: 'זמן' }).click();
  await page.getByRole('main').getByText('3 עד 5 שעות', { exact: true }).click();
  await next(page);
  await expect(page.getByRole('link', { name: 'לתוכנית הלימודים' })).toBeVisible(); // the old one is still there
  await page.getByRole('button', { name: 'לבנות תוכנית חדשה' }).click();
  await expect(undo(page)).toBeEnabled({ timeout: 20_000 });
});

test('the syllabus fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await build(page, 'צילום רחוב');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('a short failure is tried again without asking the learner', async ({ page }) => {
  await build(page, 'הפסקה זמנית');
  await expect(lessons(page)).toHaveCount(4);
});
