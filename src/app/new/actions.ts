'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { checkSubject, checkText, type SubjectCheck, type TextProblem } from '@/ai/onboarding';
import { checkSafety, type SafetyResult } from '@/ai/safety';
import { MAX_SUBJECT, isCore, isTailored, nextQuestion, questionRules, readAnswer, type QuestionKey } from '@/core/onboarding';
import { cleanText } from '@/core/text';
import { createDraft, deleteDraft, getDraft, saveAnswer, saveTailored } from '@/db/drafts';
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
    const others = (Object.keys(draft.answers) as QuestionKey[]).filter((name) => name !== key && name !== 'goal' && questionRules(name, draft)?.text === 'free');
    const [safety, problem] = await Promise.all([
      checkSafety({
        subject: draft.subject,
        goal: key === 'goal' ? answer.text : draft.answers.goal?.text,
        details: [...others.map((name) => draft.answers[name]!.text), key === 'goal' ? '' : answer.text].filter(Boolean),
      }),
      checkText({ subject: draft.subject, question, text: answer.text, isGoal: key === 'goal' }),
    ]);
    if (safety !== 'allowed') return safety;
    if (problem) return problem;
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
