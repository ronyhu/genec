'use server';

import { getTranslations } from 'next-intl/server';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { GeminiBlocked, GeminiDailyLimit } from '@/ai/gemini';
import { checkText, type TextProblem } from '@/ai/onboarding';
import { checkSafety, isWritingAllowed, type SafetyResult } from '@/ai/safety';
import { outlineText } from '@/ai/syllabus';
import { nextQuestion, typedTexts, type Draft } from '@/core/onboarding';
import { MAX_LESSONS, MAX_LESSON_TITLE, MAX_REQUEST, chosenModules, countAll, editSchema, typedTitles, type SimpleEdit, type Syllabus } from '@/core/syllabus';
import { cleanText } from '@/core/text';
import { getCourse } from '@/db/courses';
import { getLatestDraft } from '@/db/drafts';
import { approveSyllabus, dismissFailedJob, editSyllabus, getLatestSyllabus, startJob, undoEdit } from '@/db/syllabuses';
import { inShortCalls } from '../../slow-check';

// Null means it worked. `stale` means the syllabus isn't what the browser showed anymore.
export type SyllabusProblem = TextProblem | Exclude<SafetyResult, 'allowed'> | 'stale' | 'full';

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

export const undo = async (courseId: string, version: number): Promise<SyllabusProblem | null> => {
  const draft = await getLatestDraft(courseId);
  const saved = draft && (await undoEdit(draft.id, Number(version)));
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

// The three actions below wait for Gemini, so they work in short calls. See slow-check.ts.
export type SlowResult = SyllabusProblem | null | 'working';

export const addLesson = async (courseId: string, moduleId: string, input: string): Promise<SlowResult> => {
  const draft = await getLatestDraft(courseId);
  const title = cleanText(String(input));
  if (!draft || !title || title.length > MAX_LESSON_TITLE) return 'unclear';
  const question = (await getTranslations('syllabus'))('add');
  const result = await inShortCalls(JSON.stringify([draft.id, 'add', moduleId, title]), async () => {
    const { syllabus } = await getLatestSyllabus(draft);
    if (!syllabus) return 'stale';
    if (countAll(syllabus) >= MAX_LESSONS) return 'full';
    const problem = await checkTyped(draft, syllabus, question, title);
    if (problem) return problem;
    const edit = { type: 'add', moduleId: String(moduleId), id: crypto.randomUUID(), title } as const;
    return (await editSyllabus(draft.id, edit, { draft, titles: typedTitles(syllabus) })) ? null : 'stale';
  });
  if (result === null || result === 'stale') refresh();
  return result;
};

export const requestChange = async (courseId: string, input: string): Promise<SlowResult> => {
  const draft = await getLatestDraft(courseId);
  const request = cleanText(String(input));
  if (!draft || !request || request.length > MAX_REQUEST) return 'unclear';
  const question = (await getTranslations('syllabus.change'))('label');
  const result = await inShortCalls(JSON.stringify([draft.id, 'change', request]), async () => {
    const { syllabus } = await getLatestSyllabus(draft);
    if (!syllabus) return 'stale';
    const problem = await checkTyped(draft, syllabus, question, request);
    return problem ?? ((await startJob(draft.id, 'change', request)) ? null : 'stale'); // the worker checks again before it writes
  });
  if (result === null || result === 'stale') refresh();
  return result;
};

// The browser sends only which version it shows. If that isn't the latest, nobody approved the latest.
// Everything is judged once more, exactly as it will be created: edits may have removed what made the rest acceptable.
export const approve = async (courseId: string, version: number): Promise<SlowResult> => {
  const draft = await getLatestDraft(courseId);
  if (!draft) return (await getCourse(courseId)) ? null : 'stale'; // an earlier call already created the course
  const result = await inShortCalls(JSON.stringify([draft.id, 'approve', version]), async () => {
    const state = await getLatestSyllabus(draft);
    if (!state.syllabus || state.version !== version) return 'stale';
    const course = { ...state.syllabus, modules: chosenModules(state.syllabus) };
    const { goal, details } = typedTexts(draft);
    const [safety, plan] = await Promise.all([
      checkSafety({ subject: draft.subject, goal, details: [...details, ...typedTitles(course)] }),
      isWritingAllowed({ subject: draft.subject, goal }, outlineText(course)).then((allowed) => (allowed ? 'allowed' : 'not_allowed'), explainFailure),
    ]);
    if (safety !== 'allowed') return safety;
    if (plan !== 'allowed') return plan;
    return (await approveSyllabus(draft, version)) ? null : 'stale';
  });
  if (result === 'stale') refresh();
  return result; // the browser then opens the course
};

const explainFailure = (error: unknown) => {
  console.error('Could not check the syllabus:', error);
  if (error instanceof GeminiBlocked) return 'not_allowed';
  return error instanceof GeminiDailyLimit ? 'daily_limit' : 'unavailable';
};
