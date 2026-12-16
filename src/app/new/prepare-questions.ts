import { writeQuestions } from '@/ai/onboarding';
import { saveTailored } from '@/db/drafts';
import type { Locale } from '@/i18n/locales';

// Writing the subject-specific questions starts in the background after the goal, and the page that shows them may ask again.
// Remembering what is already running keeps us from paying for the same work twice. On globalThis, so it survives code reloads.
const store = globalThis as { preparing?: Map<string, Promise<boolean>> };
const running = (store.preparing ??= new Map());

export const prepareQuestions = (course: { id: string; subject: string; goal: string; locale: Locale }) => {
  const key = `${course.id} ${course.goal}`;
  const current = running.get(key);
  if (current) return current;
  const work = writeQuestions(course)
    .then((questions) => saveTailored(course.id, course.goal, questions))
    .then(() => true)
    .catch((error) => {
      console.error('Could not prepare the questions:', error);
      return false;
    })
    .finally(() => running.delete(key));
  running.set(key, work);
  return work;
};
