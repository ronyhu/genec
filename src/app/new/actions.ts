'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { checkText, type Verdict } from '@/ai/onboarding';
import { MAX_SUBJECT, isCore, isTailored, nextQuestion, questionRules, readAnswer } from '@/core/onboarding';
import { createDraft, deleteDraft, getDraft, saveAnswer, saveTailored } from '@/db/drafts';
import { prepareQuestions } from './prepare-questions';

// Each action returns a problem to show, or moves on to the next page.
export type Problem = Exclude<Verdict, 'relevant'> | 'invalid';

export const startCourse = async (input: string): Promise<Problem> => {
  const subject = String(input).trim();
  if (!subject || subject.length > MAX_SUBJECT) return 'invalid';
  const t = await getTranslations('home');
  const verdict = await checkText({ question: t('title'), text: subject });
  if (verdict !== 'relevant') return verdict;
  redirect(`/new/${await createDraft(subject)}/goal`);
};

export const answerQuestion = async (courseId: string, key: string, input: unknown): Promise<Problem> => {
  const draft = await getDraft(courseId);
  if (!draft || !(isCore(key) || isTailored(key))) return 'invalid';
  const rules = questionRules(key, draft);
  const answer = rules && readAnswer(rules, input);
  if (!answer) return 'invalid';

  if (rules.text === 'free' && answer.text && answer.text !== draft.answers[key]?.text) {
    const t = await getTranslations('onboarding.questions');
    const question = isCore(key) ? t(`${key}.title`) : draft.tailored[key]!.question;
    const verdict = await checkText({ subject: draft.subject, question, text: answer.text });
    if (verdict !== 'relevant') return verdict;
  }
  await saveAnswer(draft, key, answer);

  const changed = { ...draft, answers: { ...draft.answers, [key]: answer } };
  const locale = await getLocale();
  // after() runs once the reply was sent, so the learner moves on while Gemini writes.
  if (key === 'goal' && !draft.answers.knowledge && (!draft.tailored.knowledge || answer.text !== draft.answers.goal?.text)) {
    after(() => prepareQuestions({ id: draft.id, subject: draft.subject, goal: answer.text, locale }));
  }
  const next = nextQuestion(changed);
  refresh(); // the list of steps at the side changed too
  redirect(`/new/${draft.id}${next ? `/${next}` : ''}`);
};

// The waiting page calls this. It joins work that is already running, or starts it again.
export const waitForQuestions = async (courseId: string) => {
  const draft = await getDraft(courseId);
  if (!draft?.answers.goal) return false;
  if (!draft.tailored.knowledge) {
    const ready = await prepareQuestions({ id: draft.id, subject: draft.subject, goal: draft.answers.goal.text, locale: await getLocale() });
    if (!ready) return false;
  }
  refresh();
  return true;
};

// When Gemini isn't available: the same questions, answered in free text.
export const askGeneralQuestions = async (courseId: string) => {
  const draft = await getDraft(courseId);
  if (!draft?.answers.goal) return;
  const t = await getTranslations('onboarding.general');
  const { subject } = draft;
  await saveTailored(draft.id, draft.answers.goal.text, {
    knowledge: { question: t('knowledge', { subject }), hint: t('knowledgeHint'), options: [] },
    focus: { question: t('focus', { subject }), hint: t('focusHint'), options: [] },
  });
  refresh();
};

export const discardDraft = async (courseId: string) => {
  await deleteDraft(courseId);
  redirect('/');
};
