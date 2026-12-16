'use server';

import { refresh } from 'next/cache';
import { markCompleted, markStarted, saveAttempt } from '@/db/progress';

// What the browser may ask the server to save on the lesson page.
// refresh() updates the page, and makes sure going back never shows old progress.

export const startLesson = async (lessonId: string) => {
  if (await markStarted(lessonId)) refresh();
};

export const finishLesson = async (lessonId: string, completed: boolean) => {
  await markCompleted(lessonId, completed);
  refresh();
};

export const saveAnswer = async (exerciseId: string, answer: unknown) => {
  const saved = await saveAttempt(exerciseId, answer);
  if (saved) refresh();
  return saved;
};
