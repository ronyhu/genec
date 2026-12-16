// Courses that are still being set up.
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { cache } from 'react';
import { TAILORED_QUESTIONS, isCore, isTailored, type Answer, type Draft, type QuestionKey, type TailoredKey, type TailoredQuestion } from '@/core/onboarding';
import { getDatabase } from './client';
import { getCurrentUser } from './current-user';
import { isId } from './is-id';
import { courseAnswers, courses } from './schema';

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
  return rows.map((row) => {
    const draft: Draft = { ...row, answers: {}, tailored: {} };
    for (const { courseId, question, tailored, selected, text } of saved) {
      if (courseId !== row.id || !(isCore(question) || isTailored(question))) continue;
      if (selected) draft.answers[question] = { selected, text };
      if (tailored && isTailored(question)) draft.tailored[question] = tailored;
    }
    return draft;
  });
};

export const getDrafts = () => loadDrafts();

export const getDraft = cache(async (courseId: string) => (isId(courseId) ? (await loadDrafts(courseId))[0] ?? null : null));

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
  const draft = await getDraft(courseId);
  if (draft) await getDatabase().delete(courses).where(and(eq(courses.id, draft.id), eq(courses.status, 'onboarding')));
};

// The functions below expect a draft from getDraft, which checks whose course it is.

export const saveAnswer = (draft: Draft, question: QuestionKey, { selected, text }: Answer) =>
  getDatabase().transaction(async (tx) => {
    await tx
      .insert(courseAnswers)
      .values({ courseId: draft.id, question, selected, text })
      .onConflictDoUpdate({ target: [courseAnswers.courseId, courseAnswers.question], set: { selected, text } });
    // The course itself also has a goal and a language, used wherever the course is shown.
    if (question === 'language') await tx.update(courses).set({ language: selected[0] }).where(eq(courses.id, draft.id));
    if (question === 'goal') {
      await tx.update(courses).set({ goal: text || null }).where(eq(courses.id, draft.id));
      // Tailored questions fit the old goal, so write them again, except those already answered.
      if (text !== (draft.answers.goal?.text ?? '') && !TAILORED_QUESTIONS.some((key) => draft.answers[key])) {
        await tx.delete(courseAnswers).where(and(eq(courseAnswers.courseId, draft.id), inArray(courseAnswers.question, [...TAILORED_QUESTIONS])));
      }
    }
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
