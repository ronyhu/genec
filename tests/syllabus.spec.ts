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

const addLesson = async (page: Page, name: string) => {
  await page.getByLabel('שיעור חדש במודול').first().fill(name);
  await page.getByRole('button', { name: 'להוסיף שיעור' }).first().click();
  await expect(lessons(page).filter({ hasText: name })).toHaveCount(1);
};
const approve = (page: Page) => page.getByRole('button', { name: 'לאשר וליצור את הקורס' });

test('answers and added lessons are always judged together', async ({ page }) => {
  await build(page, 'כימיה ביתית', 'בטיחות');
  await addLesson(page, 'חומר מסוכן'); // fine, because of the goal
  await page.getByRole('navigation', { name: 'שלבי ההכנה' }).getByRole('link', { name: 'מטרה' }).click();
  await page.getByLabel('המטרה שלכם').fill('');
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  await expect(page.getByText('Genec לא יכול לעזור עם זה')).toBeVisible();
});

test('approval judges exactly what will be created', async ({ page }) => {
  await build(page, 'מעבדה');
  await addLesson(page, 'בטיחות');
  await addLesson(page, 'חומר מסוכן'); // fine, because of the other lesson
  await page.getByRole('button', { name: 'כבר יודעים: בטיחות' }).click(); // which is now left out
  await expect(page.getByText('5 שיעורים ופרויקט מסכם')).toBeVisible();
  await approve(page).click();
  await expect(page.getByText('Genec בונה רק קורסים')).toBeVisible();
  await expect(page).toHaveURL(/syllabus/);
});

test('what AI says about its change is checked too', async ({ page }) => {
  await build(page, 'סרוגות');
  await page.getByLabel('מה לשנות').fill('סיכום אחר');
  await page.getByRole('button', { name: 'לעדכן את התוכנית' }).click();
  await expect(page.getByText('התוכנית לא עודכנה')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('הנה איך להעליב')).toHaveCount(0);
});

test('only the version on the screen can be approved or undone', async ({ page, context }) => {
  await build(page, 'פיסול');
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByRole('button', { name: 'להסיר: שיעור ג' }).click();
  await expect(undo(other)).toBeEnabled();
  await expect(other.getByText('3 שיעורים ופרויקט מסכם')).toBeVisible();
  await expect(approve(other)).toBeEnabled(); // the edit is shown before it's saved, and this waits for the save
  await other.reload();
  await expect(lessons(other)).toHaveCount(3);
  await approve(page).click();
  await expect(page.getByText('התוכנית השתנתה בינתיים')).toBeVisible();
  await expect(lessons(page)).toHaveCount(3); // now it shows the latest
  await approve(page).click();
  await expect(page).toHaveURL(/\/courses\//);
});

test('a syllabus is written once, even when only its review failed', async ({ page }) => {
  test.setTimeout(60_000);
  await reachSummary(page, 'ביקורת סרטים');
  await page.getByRole('button', { name: 'לבנות תוכנית לימודים' }).click();
  await expect(title(page)).toHaveText('קורס ביקורת סרטים', { timeout: 40_000 });
});

test('saving the same answer keeps the work going, and slow checks do not block the page', async ({ page }) => {
  test.setTimeout(60_000);
  await reachSummary(page, 'קצב איטי');
  await page.getByRole('button', { name: 'לבנות תוכנית לימודים' }).click();
  await expect(title(page)).toHaveText('בונים את תוכנית הלימודים שלכם');
  await page.getByRole('navigation', { name: 'שלבי ההכנה' }).getByRole('link', { name: 'זמן' }).click();
  await expect(title(page)).toHaveText('כמה זמן תרצו להקדיש בשבוע?');
  await next(page);
  await page.getByRole('link', { name: 'לתוכנית הלימודים' }).click();
  await expect(title(page)).toHaveText('קורס קצב איטי', { timeout: 30_000 });
  await approve(page).click(); // takes longer than one short call
  await expect(page.getByRole('button', { name: 'להסיר: שיעור א' })).toBeDisabled(); // an edit now would be lost
  await expect(page).toHaveURL(/\/courses\//, { timeout: 15_000 });
});
