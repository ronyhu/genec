import { isCore, isTailored, type Draft } from '@/core/onboarding';
import type { courseAnswers } from './schema';

// Turns the rows of a course into a draft. Used by the app and the worker.
export const toDraft = (course: { id: string; subject: string }, saved: (typeof courseAnswers.$inferSelect)[]): Draft => {
  const draft: Draft = { id: course.id, subject: course.subject, answers: {}, tailored: {} };
  for (const { courseId, question, tailored, selected, text } of saved) {
    if (courseId !== course.id || !(isCore(question) || isTailored(question))) continue;
    if (selected) draft.answers[question] = { selected, text };
    if (tailored && isTailored(question)) draft.tailored[question] = tailored;
  }
  return draft;
};
