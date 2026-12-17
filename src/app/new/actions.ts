'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { checkSubject, checkText, type SubjectCheck, type TextProblem } from '@/ai/onboarding';
import { checkSafety, type SafetyResult } from '@/ai/safety';
import { MAX_SUBJECT, isCore, isTailored, nextQuestion, questionRules, readAnswer, typedTexts, type Answer, type Draft, type QuestionKey } from '@/core/onboarding';
import { typedTitles } from '@/core/syllabus';
import { cleanText, isolate } from '@/core/text';
import { createDraft, deleteDraft, getLatestDraft, saveAnswer, saveTailored } from '@/db/drafts';
import { getLatestSyllabus } from '@/db/syllabuses';
import { prepareQuestions } from './prepare-questions';

// Each action returns a problem to show, or moves on to the next page.
type Refusal = Exclude<SafetyResult, 'allowed'>;
export type Problem = TextProblem | Refusal | 'invalid';
export type SubjectProblem = NonNullable<SubjectCheck> | { problem: Refusal | 'invalid'; suggestions: [] };

// A subject picked from our own suggestions isn't asked to be narrower again. Every other rule still applies,
// because the browser sends it, and anything from the browser can be changed on the way.
export const startCourse = async (input: string, suggested = false): Promise<SubjectProblem> => {
  const subject = cleanText(String(input));
  if (!subject || subject.length > MAX_SUBJECT) return { problem: 'invalid', suggestions: [] };
  const [safety, result] = await Promise.all([checkSafety({ subject }), checkSubject(subject)]);
  if (safety !== 'allowed') return { problem: safety, suggestions: [] };
  if (result && !(suggested === true && result.problem === 'too_broad')) return result;
  const id = await createDraft(subject);
  refresh(); // so Back shows the new course on the home page
  redirect(`/new/${id}/goal`);
};

export const answerQuestion = async (courseId: string, key: string, input: unknown): Promise<Problem> => {
  if (!(isCore(key) || isTailored(key))) return 'invalid';
  let asked: string | undefined;
  // If another tab saves something while we check, we check again with the new answers.
  for (let attempt = 1; attempt <= 3; attempt++) {
    const draft = await getLatestDraft(courseId);
    if (!draft) return 'invalid';
    const question = isTailored(key) ? JSON.stringify(draft.tailored[key]) : key;
    if (asked !== undefined && asked !== question) {
      refresh(); // a new goal replaced this question, so the answer belongs to one that's gone
      return 'invalid';
    }
    asked = question;
    const rules = questionRules(key, draft);
    const answer = rules && readAnswer(rules, input);
    if (!answer) return 'invalid';
    const { syllabus } = await getLatestSyllabus(draft);
    const titles = syllabus ? typedTitles(syllabus) : [];
    const problem = await checkAnswer(draft, key, answer, titles);
    if (problem) return problem;

    const saved = await saveAnswer(draft, key, answer, titles);
    if (!saved) continue;
    const locale = await getLocale();
    // after() runs once the reply was sent, so the learner moves on while Gemini writes.
    if (key === 'goal' && !saved.tailored.knowledge) after(() => prepareQuestions({ id: saved.id, subject: saved.subject, goal: answer.text, locale }));
    const next = nextQuestion(saved);
    refresh(); // the list of steps at the side changed too
    redirect(`/new/${saved.id}${next ? `/${next}` : ''}`);
  }
  return 'unavailable';
};

// Judges all typed texts together, as they would be after saving. That includes removing a text:
// it may have been the reason the others were fine.
const checkAnswer = async (draft: Draft, key: QuestionKey, answer: Answer, titles: string[]): Promise<Problem | null> => {
  if (questionRules(key, draft)?.text !== 'free' || answer.text === (draft.answers[key]?.text ?? '')) return null;
  const { goal, details } = typedTexts({ ...draft, answers: { ...draft.answers, [key]: answer } });
  const t = await getTranslations('onboarding.questions');
  const question = isCore(key) ? t(`${key}.title`) : draft.tailored[key]!.question;
  const [safety, problem] = await Promise.all([
    goal || details.length || titles.length ? checkSafety({ subject: draft.subject, goal, details: [...details, ...titles] }) : 'allowed' as const, // the subject alone was checked before
    answer.text ? checkText({ subject: draft.subject, question, text: answer.text, isGoal: key === 'goal' }) : null,
  ]);
  return safety === 'allowed' ? problem : safety;
};

// The waiting page calls this again and again. Each call is short, because other actions, such as deleting, wait for it.
// `restart` tries again if the last attempt failed.
export const waitForQuestions = async (courseId: string, restart: boolean): Promise<'ready' | 'working' | 'failed'> => {
  const draft = await getLatestDraft(courseId);
  if (!draft?.answers.goal) return 'failed';
  if (!draft.tailored.knowledge) {
    const work = prepareQuestions({ id: draft.id, subject: draft.subject, goal: draft.answers.goal.text, locale: await getLocale() }, restart === true);
    const result = await Promise.race([work, new Promise<'working'>((resolve) => setTimeout(resolve, 2000, 'working'))]);
    if (result === 'failed') return 'failed';
    if (result !== 'ready') return 'working'; // when outdated, the next call asks for the new goal's questions
  }
  refresh();
  return 'ready';
};

// When Gemini isn't available: the same questions, answered in free text.
export const askGeneralQuestions = async (courseId: string) => {
  const draft = await getLatestDraft(courseId);
  if (!draft?.answers.goal) return;
  const t = await getTranslations('onboarding.general');
  const subject = isolate(draft.subject);
  await saveTailored(draft.id, draft.answers.goal.text, {
    knowledge: { question: t('knowledge', { subject }), hint: t('knowledgeHint'), options: [] },
    focus: { question: t('focus', { subject }), hint: t('focusHint'), options: [] },
  });
  refresh();
};

export const discardDraft = async (courseId: string) => {
  await deleteDraft(courseId);
  refresh(); // so Back doesn't show the deleted course
  redirect('/');
};
