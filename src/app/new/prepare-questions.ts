import { writeQuestions } from '@/ai/onboarding';
import { saveTailored } from '@/db/drafts';
import type { Locale } from '@/i18n/locales';

// Writing the subject-specific questions starts in the background after the goal, and the page that shows them asks for it too.
// Remembering what is already running keeps us from paying for the same work twice. On globalThis, so it survives code reloads.
// A failure is remembered as well, until someone asks to try again.
type Job = { work: Promise<boolean>; failed: boolean };
const store = globalThis as { questionJobs?: Map<string, Job> };
const jobs = (store.questionJobs ??= new Map());

export const prepareQuestions = (course: { id: string; subject: string; goal: string; locale: Locale }, restart = true) => {
  const key = `${course.id} ${course.goal}`;
  const current = jobs.get(key);
  if (current && !(current.failed && restart)) return current.work;
  const job: Job = {
    failed: false,
    work: writeQuestions(course)
      .then((questions) => saveTailored(course.id, course.goal, questions))
      .then(() => {
        jobs.delete(key);
        return true;
      })
      .catch((error) => {
        console.error('Could not prepare the questions:', error);
        job.failed = true;
        return false;
      }),
  };
  jobs.set(key, job);
  return job.work;
};
