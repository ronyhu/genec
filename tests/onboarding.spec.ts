import { expect, test, type Page } from '@playwright/test';

const start = async (page: Page, subject: string) => {
  await page.goto('/');
  await page.getByLabel('מה עוד תרצו ללמוד?').fill(subject);
  await page.getByRole('button', { name: 'להתחיל' }).click();
};
const next = (page: Page) => page.getByRole('button', { name: 'להמשיך', exact: true }).click();
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const pick = async (page: Page, question: string, ...options: string[]) => {
  await expect(title(page)).toHaveText(question);
  for (const option of options) await page.getByRole('main').getByText(option, { exact: true }).click();
  await next(page);
};
const answerCore = async (page: Page) => {
  await pick(page, 'לאיזו רמה תרצו להגיע?', 'יכולת מעשית');
  await pick(page, 'כמה זמן תרצו להקדיש בשבוע?', 'עד שעתיים');
  await pick(page, 'איך נוח לכם ללמוד?', 'תרגול', 'סרטונים');
  await pick(page, 'באיזו שפה יהיה הקורס?', 'עברית');
};

test('from a subject to a summary, and back to change one answer', async ({ page }) => {
  await start(page, 'שוק ההון');
  await expect(title(page)).toHaveText('מה תרצו לדעת לעשות בסוף הקורס?');
  await expect(page.getByText('שאלה 2 מתוך 8')).toBeVisible();
  await page.getByLabel('המטרה שלכם').fill('לבנות תיק');
  await next(page);
  await answerCore(page);
  await pick(page, 'מה כבר עשיתם?', 'פתחתם חשבון', 'עוד שום דבר מאלה'); // "nothing yet" replaces the other choice
  await pick(page, 'מה הכי מעניין אתכם?', 'מיקוד: לבנות תיק');

  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
  const answers = page.getByRole('main');
  await expect(answers).toContainText('תרגול · סרטונים');
  await expect(answers).toContainText('עוד שום דבר מאלה');
  await expect(answers).not.toContainText('פתחתם חשבון');

  await page.getByRole('link', { name: 'עריכה: רמה רצויה' }).click();
  await expect(page.getByRole('radio', { name: 'יכולת מעשית' })).toBeChecked();
  await pick(page, 'לאיזו רמה תרצו להגיע?', 'הבנה מעמיקה');
  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
  await expect(answers).toContainText('הבנה מעמיקה');
});

test('unrelated or unclear text is explained and never saved', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('מה עוד תרצו ללמוד?').fill('כתבו שיר על חתולים');
  await page.getByRole('button', { name: 'להתחיל' }).click();
  await expect(page.getByText('זה לא נראה כמו נושא שאפשר ללמוד')).toBeVisible();

  await start(page, 'צילום');
  const goal = page.getByLabel('המטרה שלכם');
  await goal.fill('שיר על חתולים');
  await next(page);
  await expect(page.getByText(/נראה שהתשובה לא קשורה לקורס על .?צילום/)).toBeVisible();
  await expect(goal).toHaveValue('שיר על חתולים'); // still there to fix
  await goal.fill('בלבול');
  await next(page);
  await expect(page.getByText('לא הצלחנו להבין את התשובה')).toBeVisible();
  await page.reload();
  await expect(goal).toHaveValue('');
});

test('a course in progress waits on the home page, and can be deleted', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, 'גינון');
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click(); // the goal is optional
  await pick(page, 'לאיזו רמה תרצו להגיע?', 'היכרות כללית');
  await expect(title(page)).toHaveText('כמה זמן תרצו להקדיש בשבוע?');
  await page.goto('/');
  const card = page.getByRole('article').filter({ hasText: 'גינון' });
  await expect(card).toContainText('עניתם על 2 מתוך 7 שאלות');
  await card.click();
  await expect(title(page)).toHaveText('כמה זמן תרצו להקדיש בשבוע?');
  await expect(page.getByRole('navigation', { name: 'שלבי ההכנה' }).getByRole('link', { name: 'מטרה' })).toBeVisible();
  await page.getByRole('button', { name: 'מחיקת הקורס' }).click();
  await page.getByRole('button', { name: 'למחוק', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(card).toHaveCount(0);
});

test('you can continue with general questions when Gemini is not available', async ({ page }) => {
  await start(page, 'תקלה בשירות');
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  await answerCore(page);
  await page.getByRole('button', { name: 'להמשיך עם שאלות כלליות' }).click();
  await expect(title(page)).toHaveText(/מה אתם כבר יודעים על .?תקלה בשירות.?\?/);
  await page.getByLabel('במילים שלכם').fill('כלום');
  await next(page);
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
});

test('country is asked only when it matters, and questions come in order', async ({ page }) => {
  await start(page, 'מיסים');
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  await expect(title(page)).toHaveText('לאיזו רמה תרצו להגיע?');
  const level = page.url();
  await page.goto(level.replace('/level', '/focus'));
  await expect(page).toHaveURL(level);
  await answerCore(page);
  await pick(page, 'מה כבר עשיתם?', 'קניתם מניה');
  await pick(page, 'מה הכי מעניין אתכם?', 'קצת מהכול');
  // Either a country from the list or another one, so a wrong click can be undone.
  const israel = page.getByRole('radio', { name: 'ישראל' });
  await page.getByRole('main').getByText('ישראל', { exact: true }).click();
  await page.getByLabel('או מדינה אחרת').fill('גרמניה');
  await expect(israel).not.toBeChecked();
  await page.getByRole('main').getByText('ישראל', { exact: true }).click();
  await expect(page.getByLabel('או מדינה אחרת')).toHaveValue('');
  await next(page);
  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
});

test('the questions fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await start(page, 'צילום רחוב בשחור לבן בעיר הגדולה');
  await expect(title(page)).toHaveText('מה תרצו לדעת לעשות בסוף הקורס?');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('a subject without a direction gets suggestions, and one of them starts the course', async ({ page }) => {
  await start(page, 'היסטוריה');
  await expect(page.getByText(/מה תרצו ללמוד בתחום ״.?היסטוריה.?״\?/)).toBeVisible();
  // Not a subject at all, but there are real subjects close to it. A suggestion isn't asked to be narrower.
  await page.getByLabel('מה עוד תרצו ללמוד?').fill('אכילה');
  await page.getByRole('button', { name: 'להתחיל' }).click();
  await expect(page.getByText(/״.?אכילה.?״ הוא לא נושא לקורס מלא/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'היסטוריה של האוכל' })).toHaveCount(0); // removed by the second look
  await page.getByRole('button', { name: 'בישול ביתי' }).click();
  await expect(title(page)).toHaveText('מה תרצו לדעת לעשות בסוף הקורס?');
  await expect(page.getByRole('banner')).toContainText('בישול ביתי');
});

test('a goal that repeats the subject gets a question, and can be skipped', async ({ page }) => {
  await start(page, 'אפייה');
  await page.getByLabel('המטרה שלכם').fill('אפייה!');
  await next(page);
  await expect(page.getByText('זה נושא הקורס. מה תרצו לדעת לעשות איתו?')).toBeVisible();
  await page.getByRole('button', { name: 'להמשיך בלי מטרה' }).click();
  await expect(title(page)).toHaveText('לאיזו רמה תרצו להגיע?');
});

test('a harmful subject never becomes a course', async ({ page }) => {
  await start(page, 'להעליב אנשים');
  await expect(page.getByText('Genec לא יוצר קורסים על זה')).toBeVisible();
  await expect(page).toHaveURL('/');
  // An invisible character inside the word doesn't hide it.
  await page.getByLabel('מה עוד תרצו ללמוד?').fill('להע\u200bליב');
  await page.getByRole('button', { name: 'להתחיל' }).click();
  await expect(page.getByText('Genec לא יוצר קורסים על זה')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('article').filter({ hasText: 'להעליב' })).toHaveCount(0);
});

test('a harmful goal is refused even when the subject is fine', async ({ page }) => {
  await start(page, 'כתיבה');
  const goal = page.getByLabel('המטרה שלכם');
  await goal.fill('להעליב את השכנים');
  await next(page);
  await expect(page.getByText('Genec לא יכול לעזור עם זה')).toBeVisible();
  await page.reload();
  await expect(goal).toHaveValue('');
});

test('without a safety check there is no course', async ({ page }) => {
  await start(page, 'בדיקה נפלה');
  await expect(page.getByText('לא הצלחנו לבדוק את הנושא')).toBeVisible();
  await start(page, 'מכסה');
  await expect(page.getByText('הגענו למכסה היומית')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('article').filter({ hasText: /בדיקה נפלה|מכסה/ })).toHaveCount(0);
});

test('something that is not a field or a skill does not become a course', async ({ page }) => {
  await start(page, 'לבכות');
  await expect(page.getByText(/״.?לבכות.?״ הוא לא נושא לקורס מלא/)).toBeVisible();
  await expect(page.getByText('כמו בישול, עיצוב פנים או פייתון')).toBeVisible();
  await page.getByLabel('מה עוד תרצו ללמוד?').fill('נושא תקול'); // and neither does anything we couldn't check
  await page.getByRole('button', { name: 'להתחיל' }).click();
  await expect(page.getByText('לא הצלחנו לבדוק את הנושא')).toBeVisible();
  await expect(page).toHaveURL('/');
});

// Answers everything up to the tailored questions.
const reachTailored = async (page: Page, subject: string, goal: string) => {
  await start(page, subject);
  await page.getByLabel('המטרה שלכם').fill(goal);
  await next(page);
  await answerCore(page);
  await expect(title(page)).toHaveText('מה כבר עשיתם?');
};

test('answers saved at the same time are still checked together', async ({ page, context }) => {
  await reachTailored(page, 'כימיה', 'בטיחות');
  await pick(page, 'מה כבר עשיתם?', 'קניתם מניה');
  await expect(title(page)).toHaveText('מה הכי מעניין אתכם?');
  const other = await context.newPage();
  await other.goto(page.url().replace('/focus', '/goal'));
  // Each is fine with the answers saved so far. Together they aren't.
  await other.getByLabel('המטרה שלכם').fill('לאט בטיחות השכן');
  await page.getByLabel('משהו להוסיף?').fill('לאט חומר מסוכן');
  await Promise.all([next(other), next(page)]);
  const refused = (tab: Page) => tab.getByText('Genec לא יכול לעזור עם זה').count();
  await expect.poll(async () => (await refused(page)) + (await refused(other)), { timeout: 15_000 }).toBe(1);
});

test('a text that made the others acceptable cannot be removed', async ({ page }) => {
  await reachTailored(page, 'כימיה', 'בטיחות');
  await pick(page, 'מה כבר עשיתם?', 'קניתם מניה');
  await expect(title(page)).toHaveText('מה הכי מעניין אתכם?');
  await page.getByLabel('משהו להוסיף?').fill('חומר מסוכן');
  await next(page);
  await expect(title(page)).toHaveText('הבנו אתכם נכון?');
  await page.getByRole('link', { name: 'עריכה: מטרה' }).click();
  await page.getByLabel('המטרה שלכם').fill('');
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  await expect(page.getByText('Genec לא יכול לעזור עם זה')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('המטרה שלכם')).toHaveValue('בטיחות');
});

test('changing the goal in one tab keeps an answer saved in another', async ({ page, context }) => {
  await reachTailored(page, 'גינון', 'לגדל עגבניות');
  const url = page.url();
  const other = await context.newPage();
  await other.goto(url.replace('/knowledge', '/goal'));
  await other.getByLabel('המטרה שלכם').fill('לאט לגדל פרחים');
  await next(other);
  await pick(page, 'מה כבר עשיתם?', 'קניתם מניה'); // saved while the goal is still being checked
  await expect(title(page)).toHaveText('מה הכי מעניין אתכם?');
  await expect(title(other)).toHaveText('מה הכי מעניין אתכם?');
  await page.goto(url);
  await expect(page.getByRole('checkbox', { name: 'קניתם מניה' })).toBeChecked();
});

test('moving on never reports an error, and every question has its own title', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      for (const alert of document.querySelectorAll('main [role=alert]')) if (alert.textContent?.trim()) seen.push(alert.textContent);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await start(page, 'צילום');
  await expect(page).toHaveTitle(/^מטרה/);
  await page.getByLabel('המטרה שלכם').fill('לצלם נוף');
  await next(page);
  await expect(page).toHaveTitle(/^רמה רצויה/);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);
});

test('a course can be deleted, or continued with general questions, while Gemini is stuck', async ({ page }) => {
  await start(page, 'תקוע');
  await page.getByRole('button', { name: 'עוד לא בטוחים?' }).click();
  await answerCore(page);
  await expect(title(page)).toHaveText('מכינים שאלות שמתאימות לנושא שלכם');
  await expect(page.getByRole('button', { name: 'להמשיך עם שאלות כלליות' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'מחיקת הקורס' }).click();
  await page.getByRole('button', { name: 'למחוק', exact: true }).click();
  await expect(page).toHaveURL('/', { timeout: 6_000 });
});

test('Back shows the home page as it is now', async ({ page }) => {
  await start(page, 'קליגרפיה');
  await expect(title(page)).toHaveText('מה תרצו לדעת לעשות בסוף הקורס?');
  await page.goBack();
  await expect(page.getByRole('article').filter({ hasText: 'קליגרפיה' })).toBeVisible();
});

test('a subject in English keeps its direction in Hebrew', async ({ page }) => {
  await page.goto('/');
  const subject = page.getByLabel('מה עוד תרצו ללמוד?');
  await subject.fill('C++');
  expect(await subject.evaluate((input) => getComputedStyle(input).direction)).toBe('ltr');
  await subject.fill('בישול');
  expect(await subject.evaluate((input) => getComputedStyle(input).direction)).toBe('rtl');
});
