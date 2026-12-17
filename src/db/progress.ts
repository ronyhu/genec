import { and, desc, eq } from 'drizzle-orm';
import type { Feedback } from '@/core/feedback';
import { checkAnswer, exerciseSchema } from '@/core/lessons/exercises';
import { getDatabase } from './client';
import { toExercise } from './courses';
import { getCurrentUser } from './current-user';
import { isId } from './is-id';
import { courses, exerciseAttempts, exercises, lessonProgress, lessons, modules } from './schema';

// Finds a written lesson, but only in the user's own courses.
const ownLesson = async (lessonId: string) => {
  if (!isId(lessonId)) return null;
  const user = await getCurrentUser();
  const [row] = await getDatabase()
    .select({ lessonId: lessons.id, userId: courses.userId })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, modules.courseId))
    .where(and(eq(lessons.id, lessonId), eq(lessons.status, 'ready'), eq(courses.userId, user.id)));
  return row ?? null;
};

// Returns true the first time a lesson is opened.
export const markStarted = async (lessonId: string) => {
  const row = await ownLesson(lessonId);
  if (!row) return false;
  const added = await getDatabase().insert(lessonProgress).values(row).onConflictDoNothing().returning({ id: lessonProgress.id });
  return added.length > 0;
};

export const markCompleted = async (lessonId: string, completed: boolean) => {
  const row = await ownLesson(lessonId);
  if (!row) return;
  const completedAt = completed ? new Date() : null;
  await getDatabase()
    .insert(lessonProgress)
    .values({ ...row, completedAt })
    .onConflictDoUpdate({ target: [lessonProgress.userId, lessonProgress.lessonId], set: { completedAt } });
};

// Changes only the feedback, so when the lesson was started and finished stays as it was. Null clears it.
// A lesson that was never opened has no row, and nothing to say about it, so nothing is saved. Tells whether it was.
export const saveFeedback = async (lessonId: string, feedback: Feedback | null) => {
  const row = await ownLesson(lessonId);
  if (!row) return false;
  const saved = await getDatabase()
    .update(lessonProgress)
    .set({ feedback })
    .where(and(eq(lessonProgress.userId, row.userId), eq(lessonProgress.lessonId, row.lessonId)))
    .returning({ id: lessonProgress.id });
  return saved.length > 0;
};

export const getFeedback = async (lessonId: string) => {
  const user = await getCurrentUser();
  const [row] = await getDatabase()
    .select({ feedback: lessonProgress.feedback })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.lessonId, lessonId), eq(lessonProgress.userId, user.id)));
  return row?.feedback ?? null;
};

// Checks the answer again on the server, because anything sent by a browser can be changed on the way.
export const saveAttempt = async (exerciseId: string, answer: unknown) => {
  if (!isId(exerciseId)) return false;
  const db = getDatabase();
  const [saved] = await db.select().from(exercises).where(eq(exercises.id, exerciseId));
  const lesson = saved && await ownLesson(saved.lessonId);
  if (!lesson) return false;
  const result = checkAnswer(exerciseSchema.parse(toExercise(saved)), answer);
  if (!result) return false;
  await db.insert(exerciseAttempts).values({ userId: lesson.userId, exerciseId, answer, correct: result.correct });
  return true;
};

// The latest answer to each exercise in a lesson, by exercise id.
export const getLastAnswers = async (lessonId: string): Promise<Record<string, unknown>> => {
  const user = await getCurrentUser();
  const rows = await getDatabase()
    .selectDistinctOn([exerciseAttempts.exerciseId], { exerciseId: exerciseAttempts.exerciseId, answer: exerciseAttempts.answer })
    .from(exerciseAttempts)
    .innerJoin(exercises, eq(exercises.id, exerciseAttempts.exerciseId))
    .where(and(eq(exercises.lessonId, lessonId), eq(exerciseAttempts.userId, user.id)))
    .orderBy(exerciseAttempts.exerciseId, desc(exerciseAttempts.createdAt));
  return Object.fromEntries(rows.map((row) => [row.exerciseId, row.answer]));
};
