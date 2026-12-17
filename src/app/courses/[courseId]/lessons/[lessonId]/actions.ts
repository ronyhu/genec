'use server';

import { refresh } from 'next/cache';
import { isFeedback } from '@/core/feedback';
import { markCompleted, markStarted, saveAttempt, saveFeedback } from '@/db/progress';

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

// Null clears the choice.
export const giveFeedback = async (lessonId: string, feedback: unknown) => {
  if (feedback !== null && !isFeedback(feedback)) return false;
  const saved = await saveFeedback(lessonId, feedback);
  if (saved) refresh();
  return saved;
};
