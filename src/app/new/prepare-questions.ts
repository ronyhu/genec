import type { Passed } from '@/ai/gemini';
import { questionTexts, writeQuestions } from '@/ai/onboarding';
import { checkSafety, checkWriting } from '@/ai/safety';
import { typedTexts, type Draft } from '@/core/onboarding';
import { saveTailored } from '@/db/drafts';
import type { Locale } from '@/i18n/locales';

// Writing the subject-specific questions starts in the background after the goal, and the page that shows them asks for it too.
// Remembering what is already running keeps us from paying for the same work twice. On globalThis, so it survives code reloads.
// A failure is remembered as well, until someone asks to try again.
type Job = { work: Promise<'ready' | 'outdated' | 'failed'>; failed: boolean }; // outdated: the goal changed meanwhile
const store = globalThis as { questionJobs?: Map<string, Job> };
const jobs = (store.questionJobs ??= new Map());

// `passed` is the safety check of the same texts, when it was just done. Otherwise they're checked here, because a saved text may be older than the check.
export const prepareQuestions = (draft: Draft, locale: Locale, { restart = true, passed }: { restart?: boolean; passed?: Passed | null } = {}) => {
  const { goal = '', details } = typedTexts(draft);
  const key = `${draft.id} ${goal}`;
  const current = jobs.get(key);
  if (current && !(current.failed && restart)) return current.work;
  const job: Job = {
    failed: false,
    work: writeChecked(draft.subject, goal, details, locale, passed)
      .then((questions) => saveTailored(draft.id, goal, questions))
      .then((saved) => {
        jobs.delete(key);
        return saved ? 'ready' as const : 'outdated' as const;
      })
      .catch((error) => {
        console.error('Could not prepare the questions:', error);
        job.failed = true;
        return 'failed' as const;
      }),
  };
  jobs.set(key, job);
  return job.work;
};

// Checked before, because the texts are sent, and after, because the learner will see what AI wrote.
const writeChecked = async (subject: string, goal: string, details: string[], locale: Locale, passed?: Passed | null) => {
  const safety = passed ?? (await checkSafety({ subject, goal, details }));
  if (typeof safety === 'string') throw new Error(`The safety check answered ${safety}.`);
  const questions = await writeQuestions({ subject, goal, locale }, safety);
  if (!(await checkWriting({ subject, goal }, questionTexts(questions)))) throw new Error('The questions are not allowed.');
  return questions;
};
