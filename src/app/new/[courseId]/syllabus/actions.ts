'use server';

import { getTranslations } from 'next-intl/server';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { GeminiDailyLimit } from '@/ai/gemini';
import { checkText, type TextProblem } from '@/ai/onboarding';
import { checkSafety, isWritingAllowed, type SafetyResult } from '@/ai/safety';
import { outlineText } from '@/ai/syllabus';
import { nextQuestion, typedTexts, type Draft } from '@/core/onboarding';
import { MAX_LESSON_TITLE, MAX_REQUEST, editSchema, typedTitles, type SimpleEdit, type Syllabus } from '@/core/syllabus';
import { cleanText } from '@/core/text';
import { getLatestDraft } from '@/db/drafts';
import { approveSyllabus, dismissFailedJob, editSyllabus, getLatestSyllabus, startJob, undoEdit } from '@/db/syllabuses';

// Null means it worked. `stale` means the syllabus isn't what the browser showed anymore.
export type SyllabusProblem = TextProblem | Exclude<SafetyResult, 'allowed'> | 'stale';

export const buildSyllabus = async (courseId: string) => {
  const draft = await getLatestDraft(courseId);
  if (!draft || nextQuestion(draft)) return;
  await startJob(draft.id, 'syllabus'); // the worker takes it from here
  refresh();
  redirect(`/new/${draft.id}/syllabus`);
};

// `quick` uses the simpler model. Everything is checked for safety in the same way.
export const retryJob = async (courseId: string, quick: boolean) => {
  const draft = await getLatestDraft(courseId);
  if (!draft) return;
  const { job } = await getLatestSyllabus(draft);
  if (job?.status === 'failed') await startJob(draft.id, job.kind, job.request, quick === true);
  refresh();
};

export const dismissProblem = async (courseId: string) => {
  const draft = await getLatestDraft(courseId);
  if (draft) await dismissFailedJob(draft.id);
  refresh();
};

export const changeItem = async (courseId: string, input: SimpleEdit): Promise<SyllabusProblem | null> => {
  const draft = await getLatestDraft(courseId);
  const edit = editSchema.safeParse(input);
  const saved = draft && edit.success && (await editSyllabus(draft.id, edit.data));
  refresh();
  return saved ? null : 'stale';
};

export const undo = async (courseId: string): Promise<SyllabusProblem | null> => {
  const draft = await getLatestDraft(courseId);
  const saved = draft && (await undoEdit(draft.id));
  refresh();
  return saved ? null : 'stale';
};

// Judged together with everything else the learner wrote for this course.
const checkTyped = async (draft: Draft, syllabus: Syllabus, question: string, text: string): Promise<SyllabusProblem | null> => {
  const { goal, details } = typedTexts(draft);
  const [safety, problem] = await Promise.all([
    checkSafety({ subject: draft.subject, goal, details: [...details, ...typedTitles(syllabus), text] }),
    checkText({ subject: draft.subject, question, text, isGoal: false }),
  ]);
  return safety === 'allowed' ? problem : safety;
};

export const addLesson = async (courseId: string, moduleId: string, input: string): Promise<SyllabusProblem | null> => {
  const draft = await getLatestDraft(courseId);
  const title = cleanText(String(input));
  if (!draft || !title || title.length > MAX_LESSON_TITLE) return 'unclear';
  const { syllabus } = await getLatestSyllabus(draft);
  if (!syllabus) return 'stale';
  const t = await getTranslations('syllabus');
  const problem = await checkTyped(draft, syllabus, t('add'), title);
  if (problem) return problem;
  const checked = JSON.stringify(typedTitles(syllabus));
  const edit = { type: 'add', moduleId: String(moduleId), id: crypto.randomUUID(), title } as const;
  const saved = await editSyllabus(draft.id, edit, (current) => JSON.stringify(typedTitles(current)) === checked);
  refresh();
  return saved ? null : 'stale';
};

export const requestChange = async (courseId: string, input: string): Promise<SyllabusProblem | null> => {
  const draft = await getLatestDraft(courseId);
  const request = cleanText(String(input));
  if (!draft || !request || request.length > MAX_REQUEST) return 'unclear';
  const { syllabus } = await getLatestSyllabus(draft);
  if (!syllabus) return 'stale';
  const t = await getTranslations('syllabus.change');
  const problem = await checkTyped(draft, syllabus, t('label'), request);
  if (problem) return problem;
  const started = await startJob(draft.id, 'change', request); // the worker checks again before it writes
  refresh();
  return started ? null : 'stale';
};

// The browser sends nothing about the content. What's approved is what's saved, and it can't change in between.
export const approve = async (courseId: string): Promise<SyllabusProblem | null> => {
  const draft = await getLatestDraft(courseId);
  const { syllabus } = draft ? await getLatestSyllabus(draft) : { syllabus: null };
  if (!draft || !syllabus) return 'stale';
  if (typedTitles(syllabus).length > 0) {
    // AI's own text was checked when it was written. Lessons the learner added make it a new whole.
    try {
      if (!(await isWritingAllowed(draft.subject, outlineText(syllabus)))) return 'not_allowed';
    } catch (error) {
      console.error('Could not check the syllabus:', error);
      return error instanceof GeminiDailyLimit ? 'daily_limit' : 'unavailable';
    }
  }
  if (!(await approveSyllabus(draft.id, syllabus))) {
    refresh();
    return 'stale';
  }
  refresh();
  redirect(`/courses/${draft.id}`);
};
