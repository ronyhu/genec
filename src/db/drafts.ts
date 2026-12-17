// Courses that are still being set up.
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { cache } from 'react';
import { CORE_QUESTIONS, TAILORED_QUESTIONS, isCore, isTailored, type Answer, type Draft, type QuestionKey, type TailoredKey, type TailoredQuestion } from '@/core/onboarding';
import { getDatabase } from './client';
import { getCurrentUser } from './current-user';
import { isId } from './is-id';
import { courseAnswers, courses } from './schema';

const toDraft = (course: { id: string; subject: string }, saved: (typeof courseAnswers.$inferSelect)[]): Draft => {
  const draft: Draft = { id: course.id, subject: course.subject, answers: {}, tailored: {} };
  for (const { courseId, question, tailored, selected, text } of saved) {
    if (courseId !== course.id || !(isCore(question) || isTailored(question))) continue;
    if (selected) draft.answers[question] = { selected, text };
    if (tailored && isTailored(question)) draft.tailored[question] = tailored;
  }
  return draft;
};

const loadDrafts = async (courseId?: string): Promise<Draft[]> => {
  const db = getDatabase();
  const user = await getCurrentUser();
  const rows = await db
    .select({ id: courses.id, subject: courses.subject })
    .from(courses)
    .where(and(eq(courses.userId, user.id), eq(courses.status, 'onboarding'), courseId ? eq(courses.id, courseId) : undefined))
    .orderBy(desc(courses.createdAt), asc(courses.id));
  if (rows.length === 0) return [];
  const saved = await db.select().from(courseAnswers).where(inArray(courseAnswers.courseId, rows.map((row) => row.id)));
  return rows.map((row) => toDraft(row, saved));
};

export const getDrafts = () => loadDrafts();

// Always reads the database. Actions use this one, because the answers may change while they wait for Gemini.
export const getLatestDraft = async (courseId: string) => (isId(courseId) ? (await loadDrafts(courseId))[0] ?? null : null);

// For pages: several parts of one page share a single read.
export const getDraft = cache(getLatestDraft);

export const createDraft = async (subject: string) => {
  const user = await getCurrentUser();
  // The subject is the title until the syllabus gives the course a better one.
  const [course] = await getDatabase()
    .insert(courses)
    .values({ userId: user.id, title: subject, subject, language: user.locale, status: 'onboarding' })
    .returning({ id: courses.id });
  return course.id;
};

export const deleteDraft = async (courseId: string) => {
  const draft = await getLatestDraft(courseId);
  if (draft) await getDatabase().delete(courses).where(and(eq(courses.id, draft.id), eq(courses.status, 'onboarding')));
};

// The functions below expect a draft from getDraft, which checks whose course it is.

// An answer was judged together with the others, so it's saved only if they're still the same.
const isUnchanged = (before: Draft, now: Draft, question: QuestionKey) =>
  [...CORE_QUESTIONS, ...TAILORED_QUESTIONS].every((key) => (before.answers[key]?.text ?? '') === (now.answers[key]?.text ?? ''))
  && (!isTailored(question) || JSON.stringify(before.tailored[question]) === JSON.stringify(now.tailored[question]));

// Returns the draft after saving. Null means something changed since `checked` was read: read it again, and check again.
export const saveAnswer = (checked: Draft, question: QuestionKey, answer: Answer): Promise<Draft | null> =>
  getDatabase().transaction(async (tx) => {
    // Locking the course makes other saves for it wait, so nothing can change between comparing and saving.
    const [course] = await tx
      .select({ id: courses.id, subject: courses.subject })
      .from(courses)
      .where(and(eq(courses.id, checked.id), eq(courses.status, 'onboarding')))
      .for('update');
    if (!course) return null;
    const now = toDraft(course, await tx.select().from(courseAnswers).where(eq(courseAnswers.courseId, course.id)));
    if (!isUnchanged(checked, now, question)) return null;

    const { selected, text } = answer;
    await tx
      .insert(courseAnswers)
      .values({ courseId: course.id, question, selected, text })
      .onConflictDoUpdate({ target: [courseAnswers.courseId, courseAnswers.question], set: { selected, text } });
    const saved: Draft = { ...now, answers: { ...now.answers, [question]: answer } };
    // The course itself also has a goal and a language, used wherever the course is shown.
    if (question === 'language') await tx.update(courses).set({ language: selected[0] }).where(eq(courses.id, course.id));
    if (question === 'goal') {
      await tx.update(courses).set({ goal: text || null }).where(eq(courses.id, course.id));
      // Tailored questions fit the old goal, so write them again, unless one was already answered.
      if (text !== (now.answers.goal?.text ?? '') && !TAILORED_QUESTIONS.some((key) => now.answers[key])) {
        await tx.delete(courseAnswers).where(and(eq(courseAnswers.courseId, course.id), inArray(courseAnswers.question, [...TAILORED_QUESTIONS])));
        return { ...saved, tailored: {} };
      }
    }
    return saved;
  });

// Saves the questions only if the goal they were written for is still the goal.
export const saveTailored = (courseId: string, goal: string, questions: Partial<Record<TailoredKey, TailoredQuestion>>) =>
  getDatabase().transaction(async (tx) => {
    const [course] = await tx
      .select({ id: courses.id })
      .from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.status, 'onboarding'), goal ? eq(courses.goal, goal) : isNull(courses.goal)))
      .for('update');
    if (!course) return;
    const rows = Object.entries(questions).map(([question, tailored]) => ({ courseId, question, tailored }));
    await tx.insert(courseAnswers).values(rows).onConflictDoNothing();
  });
