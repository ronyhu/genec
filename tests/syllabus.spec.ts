import { expect, test, type Page } from '@playwright/test';
import { eq, inArray } from 'drizzle-orm';
import { connect } from '../src/db/client';
import { LOCAL_USER_ID } from '../src/db/local-user';
import { courses, generationJobs, syllabuses, users } from '../src/db/schema';
import { TEST_DATABASE_URL } from './database';

const db = connect(TEST_DATABASE_URL);
const added: string[] = [];
// After every test, because home keeps updating while any course is still being built.
test.afterEach(async () => {
  if (added.length) await db.delete(courses).where(inArray(courses.id, added));
  added.length = 0;
});
test.afterAll(() => db.$client.end());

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
const SLOW = 'עדיין עובדים על זה ברקע. זה לוקח יותר מהרגיל';
const READY = 'תוכנית הלימודים מחכה לכם';
const card = (page: Page, subject: string) => page.locator('article').filter({ hasText: subject });
const undo = (page: Page) => page.getByRole('button', { name: 'לבטל שינוי אחרון' });

test('a syllabus is built in the background, shaped and approved', async ({ page }) => {
  await build(page, 'קרמיקה', 'להכין ספל במתנה');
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
  await expect(page.getByText('להכין ספל במתנה', { exact: true })).toBeVisible(); // the goal from onboarding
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
  await expect(title(page)).toHaveText(/^הבנייה נעצרה עד (היום|מחר) ב-\d\d:00$/, { timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeDisabled();
  await page.goto('/');
  await expect(page.getByRole('article').filter({ hasText: 'עומס' })).toContainText('אפשר להמשיך כבר עכשיו עם מודל פשוט יותר');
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

test('a busy Gemini is tried several times, and the page says that the work goes on', async ({ page }) => {
  await reachSummary(page, 'פקק תנועה');
  await page.getByRole('button', { name: 'לבנות תוכנית לימודים' }).click();
  await expect(page.getByText(SLOW)).toBeVisible({ timeout: 20_000 });
  await expect(title(page)).toHaveText('קורס פקק תנועה', { timeout: 20_000 });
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
  await expect(title(page)).toHaveText('בונים את תוכנית הלימודים שלכם');
  // The whole way, with a failed try and a new one, seen from home: the progress never goes back or disappears.
  await page.goto('/');
  await expect(card(page, 'ביקורת סרטים')).toBeVisible();
  await page.evaluate((ready) => {
    const steps: number[] = []; // every step the card showed. 0 is before it starts, and 4 is ready
    const read = () => {
      const text = [...document.querySelectorAll('article')].find((article) => article.textContent?.includes('ביקורת סרטים'))?.textContent ?? '';
      steps.push(text.includes(ready) ? 4 : Number(text.match(/שלב (\d)/)?.[1] ?? 0));
    };
    read();
    new MutationObserver(read).observe(document.body, { childList: true, subtree: true, characterData: true });
    Object.assign(window, { steps });
  }, READY);
  await expect(card(page, 'ביקורת סרטים')).toContainText('שלב 3 מתוך 3', { timeout: 20_000 });
  await expect(card(page, 'ביקורת סרטים')).toContainText(SLOW, { timeout: 20_000 }); // the review failed, and a new try goes on
  await expect(card(page, 'ביקורת סרטים')).toContainText(READY, { timeout: 20_000 });
  const steps = await page.evaluate(() => (window as unknown as { steps: number[] }).steps);
  expect(steps).toContain(3);
  expect(steps).toEqual(steps.toSorted());
  await card(page, 'ביקורת סרטים').click();
  await expect(title(page)).toHaveText('קורס ביקורת סרטים');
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

// The worker takes queued jobs, and recovers running ones that are old. It leaves these alone: running ones that are
// new, and queued ones whose time is still far away.
const LATER = new Date(Date.now() + 3600_000);
const addBuilding = async (subject: string, job: Partial<typeof generationJobs.$inferInsert> = {}) => {
  const [course] = await db.insert(courses).values({ userId: LOCAL_USER_ID, title: subject, subject, language: 'he', status: 'onboarding' }).returning();
  added.push(course.id);
  await db.insert(generationJobs).values({ courseId: course.id, kind: 'syllabus', status: 'running', stage: 'checking', tries: 1, ...job });
  return course.id;
};
const updateJob = (id: string, job: Partial<typeof generationJobs.$inferInsert>) => db.update(generationJobs).set({ updatedAt: new Date(), ...job }).where(eq(generationJobs.courseId, id));
// What the worker does when it's done, also in one step.
const finish = (id: string) => db.transaction(async (tx) => {
  await tx.delete(generationJobs).where(eq(generationJobs.courseId, id));
  await tx.insert(syllabuses).values({ courseId: id, content: { title: 'קורס', modules: [{ id: 'm', title: 'מודול', reason: '', lessons: [{ id: 'l', title: 'שיעור', description: '', depth: 'normal', typed: false }] }], project: { title: 'פרויקט', brief: '' } } });
});

const MINUTE = 60_000;
const ago = (ms: number) => new Date(Date.now() - ms);
const main = (page: Page) => page.getByRole('main');
const step = (page: Page, name: string) => main(page).getByRole('listitem').getByText(name);
// Nothing that looks like an error, and nothing to press.
const expectNoProblem = async (page: Page) => {
  await expect(main(page).getByRole('alert')).toHaveCount(0);
  await expect(main(page).getByRole('button', { name: /לנסות שוב|מודל פשוט יותר/ })).toHaveCount(0);
  await expect(main(page)).not.toContainText(/לא הצלחנו|נעצרה|לא הגיב|הניסיון הבא/);
};

test('from one try to the next nothing stops or goes back, and giving up looks different', async ({ page }) => {
  const id = await addBuilding('טוויה', { stage: 'writing' });
  await page.goto(`/new/${id}/syllabus`);
  const writing = step(page, 'מתכננים את המודולים והשיעורים');
  await expect(writing).toHaveCSS('animation-name', 'pulse');
  await expectNoProblem(page);
  const top = (await writing.boundingBox())!.y;
  for (const job of [{ status: 'queued', updatedAt: LATER }, { status: 'running', tries: 2 }, { status: 'queued', updatedAt: LATER }] as const) {
    await updateJob(id, job);
    await expect(main(page)).toContainText(SLOW);
    await expect(main(page)).toContainText('אין צורך לעשות כלום');
    await expect(title(page)).toHaveText('בונים את תוכנית הלימודים שלכם');
    await expect(writing).toHaveCSS('animation-name', 'pulse');
    expect((await writing.boundingBox())!.y).toBe(top); // the notice doesn't move the steps
    await expectNoProblem(page);
  }
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await updateJob(id, { status: 'failed', problem: 'unavailable' });
  await expect(title(page)).toHaveText('לא הצלחנו לבנות את התוכנית');
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeEnabled();
  await expect(main(page)).not.toContainText(SLOW);
  await page.goto('/');
  await expect(card(page, 'טוויה')).toContainText('תוכנית הלימודים לא נבנתה. אפשר לנסות שוב');
});

// A job with -1 tries doesn't exist in reality. Here it means "not tried yet" without being taken by the worker.
test('work that waits for its turn says that it starts by itself', async ({ page }) => {
  const id = await addBuilding('קליעה', { status: 'queued', stage: null, tries: -1, updatedAt: ago(MINUTE) });
  await page.goto(`/new/${id}/syllabus`);
  await expect(main(page)).toContainText('העבודה תתחיל מעצמה כשיגיע תורה. אין צורך לעשות כלום');
  await expect(step(page, 'עוברים על התשובות שלכם')).toHaveCSS('animation-name', 'pulse');
  await expectNoProblem(page);
  await page.goto('/');
  await expect(card(page, 'קליעה')).toContainText('העבודה על התוכנית בתור ותתחיל מעצמה');
});

test('when nobody works on it, the page does not pretend, and says that it goes on by itself', async ({ page }) => {
  const id = await addBuilding('גילוף', { status: 'queued', stage: 'writing', tries: -1, updatedAt: ago(20 * MINUTE) });
  await page.goto(`/new/${id}/syllabus`);
  await expect(title(page)).toHaveText('העבודה על התוכנית מושהית כרגע');
  await expect(main(page)).toContainText('היא תמשיך מעצמה');
  await expect(step(page, 'מתכננים את המודולים והשיעורים')).toHaveCSS('animation-name', 'none');
  await page.goto('/');
  await expect(card(page, 'גילוף')).toContainText('מושהית כרגע ותמשיך מעצמה');
  await expect(card(page, 'גילוף')).toContainText('שלב 2 מתוך 3');
});

test('the daily limit says until when, what is saved, and whether the simpler model can help', async ({ page }) => {
  const id = await addBuilding('חריטה', { status: 'failed', problem: 'daily_limit', stage: 'writing' });
  await page.goto(`/new/${id}/syllabus`);
  await expect(title(page)).toHaveText(/^הבנייה נעצרה עד (היום|מחר) ב-\d\d:00$/);
  await expect(main(page)).toContainText('כל מה שעשיתם נשמר');
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'להמשיך עם מודל פשוט יותר' })).toBeEnabled();
  await expect(main(page)).toContainText('כך אפשר להמשיך כבר עכשיו');

  await updateJob(id, { stage: 'checking' }); // the simpler model itself is at its limit
  await page.reload();
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'להמשיך עם מודל פשוט יותר' })).toHaveCount(0);
  await page.goto('/');
  await expect(card(page, 'חריטה')).toContainText('הבנייה נעצרה עד');
  await expect(card(page, 'חריטה')).not.toContainText('מודל פשוט יותר');

  await updateJob(id, { updatedAt: ago(25 * 60 * MINUTE) });
  await page.reload();
  await expect(card(page, 'חריטה')).toContainText('הבנייה נעצרה, ועכשיו אפשר להמשיך אותה');
  await page.goto(`/new/${id}/syllabus`);
  await expect(title(page)).toHaveText('אפשר להמשיך לבנות את התוכנית');
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeEnabled();
});

test('a syllabus that is not allowed asks to check the answers', async ({ page }) => {
  const id = await addBuilding('דיג', { status: 'failed', problem: 'not_allowed', stage: 'reviewing' });
  await page.goto('/');
  await expect(card(page, 'דיג')).toContainText('תוכנית הלימודים לא נבנתה. כדאי לבדוק את התשובות');
  await page.goto(`/new/${id}/syllabus`);
  await expect(main(page)).toContainText('בדקו את התשובות');
  await expect(page.getByRole('button', { name: 'להמשיך עם מודל פשוט יותר' })).toHaveCount(0);
});

test('after the last try the learner decides, and can choose the simpler model', async ({ page }) => {
  const id = await addBuilding('סתימה', { status: 'queued', stage: null, tries: 3, updatedAt: new Date(Date.now() - 3600_000) });
  await page.goto(`/new/${id}/syllabus`);
  await expect(title(page)).toHaveText('לא הצלחנו לבנות את התוכנית', { timeout: 20_000 });
  await expect(page.getByText('Gemini לא הגיב')).toHaveCSS('direction', 'rtl'); // although it starts with a Latin word
  await expect(page.getByRole('button', { name: 'לנסות שוב' })).toBeEnabled();
  await page.getByRole('button', { name: 'להמשיך עם מודל פשוט יותר' }).click();
  await expect(title(page)).toHaveText('קורס סתימה', { timeout: 20_000 });
});

test('home shows the progress of each syllabus, and updates by itself', async ({ page }) => {
  const first = await addBuilding('אריגה');
  const second = await addBuilding('קליעת סלים', { stage: 'reviewing' });
  await page.goto('/');
  await expect(card(page, 'אריגה')).toContainText('שלב 1 מתוך 3');
  await expect(card(page, 'אריגה')).toContainText('עוברים על התשובות שלכם');
  await expect(card(page, 'קליעת סלים')).toContainText('שלב 3 מתוך 3');
  const height = (await card(page, 'אריגה').boundingBox())!.height;

  // Opened now, and still open after everything below.
  await page.getByLabel('מה עוד תרצו ללמוד?').fill('נושא חצי כתוב');
  await card(page, 'אריגה').getByRole('button', { name: 'פעולות נוספות' }).click();
  const item = card(page, 'אריגה').getByRole('button', { name: 'מחיקת הקורס' });
  await item.focus();

  await updateJob(first, { stage: 'writing' });
  await expect(card(page, 'אריגה')).toContainText('שלב 2 מתוך 3');
  await expect(card(page, 'אריגה').getByRole('status')).toContainText('מתכננים את המודולים והשיעורים');
  await expect(card(page, 'קליעת סלים')).toContainText('שלב 3 מתוך 3');
  await finish(first);
  await expect(card(page, 'אריגה')).toContainText(READY);
  await expect(card(page, 'אריגה')).not.toContainText('שלב');
  expect((await card(page, 'אריגה').boundingBox())!.height).toBe(height);

  await updateJob(second, { status: 'failed', problem: 'unavailable' }); // still updating, because this one was being built
  await expect(card(page, 'קליעת סלים')).toContainText('תוכנית הלימודים לא נבנתה. אפשר לנסות שוב');
  await expect(card(page, 'קליעת סלים')).not.toContainText('שלב');
  await expect(item).toBeVisible();
  await expect(item).toBeFocused();
  await expect(page.getByLabel('מה עוד תרצו ללמוד?')).toHaveValue('נושא חצי כתוב');
});

test('home stops asking when nothing is being built', async ({ page }) => {
  const id = await addBuilding('תפירה');
  await page.goto('/');
  await expect(card(page, 'תפירה')).toContainText('שלב 1 מתוך 3');
  await finish(id);
  await expect(card(page, 'תפירה')).toContainText(READY);
  await page.waitForTimeout(1000); // a request that already started may still end
  let requests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/') requests += 1;
  });
  await page.waitForTimeout(5000);
  expect(requests).toBe(0);
});

test('the delete dialog stays open while home updates', async ({ page }) => {
  const id = await addBuilding('צורפות');
  await page.goto('/');
  await card(page, 'צורפות').getByRole('button', { name: 'פעולות נוספות' }).click();
  await card(page, 'צורפות').getByRole('button', { name: 'מחיקת הקורס' }).click();
  const keep = page.getByRole('dialog').getByRole('button', { name: 'להשאיר' });
  await expect(keep).toBeFocused();
  await updateJob(id, { stage: 'writing' });
  await expect(card(page, 'צורפות')).toContainText('שלב 2 מתוך 3');
  await finish(id);
  await expect(card(page, 'צורפות')).toContainText(READY);
  await expect(keep).toBeFocused();
});

test('home keeps the progress between two tries, and shows no bar before the first', async ({ page }) => {
  await addBuilding('נפחות', { status: 'queued', stage: null, tries: -1, updatedAt: LATER });
  const id = await addBuilding('זכוכית', { stage: 'reviewing' });
  await page.goto('/');
  await expect(card(page, 'נפחות')).toContainText('העבודה על התוכנית בתור ותתחיל מעצמה');
  await expect(card(page, 'נפחות')).not.toContainText('שלב');
  await expect(card(page, 'זכוכית')).toContainText('שלב 3 מתוך 3');
  await updateJob(id, { status: 'queued', updatedAt: LATER });
  await expect(card(page, 'זכוכית')).toContainText(SLOW);
  await expect(card(page, 'זכוכית')).toContainText('שלב 3 מתוך 3');
});

test('a change to a syllabus shows its progress, and a failed one says that the syllabus is still there', async ({ page }) => {
  const id = await addBuilding('דפוס');
  await finish(id);
  await db.insert(generationJobs).values({ courseId: id, kind: 'change', request: 'יותר תרגול', status: 'running', stage: 'writing', tries: 1 });
  await page.goto('/');
  await expect(card(page, 'דפוס')).toContainText('מעדכנים את תוכנית הלימודים: שלב 2 מתוך 3');
  await page.goto(`/new/${id}/syllabus`);
  await expect(main(page)).toContainText('מעדכנים את התוכנית');
  await expect(lessons(page)).toHaveCount(1); // the syllabus stays on the screen
  await updateJob(id, { status: 'queued', updatedAt: LATER });
  await expect(main(page)).toContainText(SLOW);
  await expect(main(page).getByRole('button', { name: 'לנסות שוב' })).toHaveCount(0);
  await expect(main(page)).not.toContainText(/לא עודכנה|הניסיון הבא/);
  await updateJob(id, { status: 'failed', problem: 'unavailable' });
  await expect(main(page)).toContainText('התוכנית לא עודכנה');
  await expect(main(page)).toContainText('יותר תרגול');
  await expect(main(page).getByRole('button', { name: 'לנסות שוב' })).toBeEnabled();
  await page.goto('/');
  await expect(card(page, 'דפוס')).toContainText('התוכנית מוכנה, אבל העדכון האחרון לא הצליח');

  await updateJob(id, { kind: 'syllabus', status: 'running', problem: null });
  await page.reload();
  await expect(card(page, 'דפוס')).toContainText('בונים את תוכנית הלימודים: שלב 2 מתוך 3');
});

test('a syllabus that was not checked yet is never sent to the browser', async ({ page }) => {
  const syllabus = { title: 'טיוטה נסתרת', modules: [], project: { title: 'טיוטה נסתרת', brief: '' } };
  const id = await addBuilding('קדרות', { stage: 'reviewing', result: { syllabus, summary: 'טיוטה נסתרת', version: 0 } });
  for (const job of [{}, { status: 'failed', problem: 'unavailable' }] as const) {
    await updateJob(id, job);
    for (const path of ['/', `/new/${id}`, `/new/${id}/syllabus`]) {
      const response = await page.goto(path);
      expect(await response!.text()).not.toContain('טיוטה נסתרת'); // also not in the data behind the page
    }
  }
});

for (const locale of ['he', 'en'] as const) {
  test(`the progress fits a phone, in ${locale}`, async ({ page }) => {
    await addBuilding(`Batik ${locale}`, { stage: 'writing' });
    await db.update(users).set({ locale }).where(eq(users.id, LOCAL_USER_ID));
    try {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto('/');
      await expect(card(page, `Batik ${locale}`)).toContainText(locale === 'he' ? 'שלב 2 מתוך 3' : 'step 2 of 3');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    } finally {
      await db.update(users).set({ locale: 'he' }).where(eq(users.id, LOCAL_USER_ID));
    }
  });
}
