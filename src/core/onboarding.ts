// The questions that turn a subject into a course. The order here is the order on screen.
// To move a question, move its key. The tailored ones come last, because AI writes them while the others are answered.
import { z } from 'zod';
import { cleanText } from './text';

export const CORE_QUESTIONS = ['goal', 'level', 'time', 'style', 'language'] as const;
export const TAILORED_QUESTIONS = ['knowledge', 'focus', 'country'] as const;
export type CoreKey = (typeof CORE_QUESTIONS)[number];
export type TailoredKey = (typeof TAILORED_QUESTIONS)[number];
export type QuestionKey = CoreKey | TailoredKey;

export const isCore = (key: string): key is CoreKey => CORE_QUESTIONS.includes(key as CoreKey);
export const isTailored = (key: string): key is TailoredKey => TAILORED_QUESTIONS.includes(key as TailoredKey);

// What AI writes for one subject. Without options, the question is answered in free text.
export const tailoredQuestionSchema = z.object({
  question: z.string().trim().min(1),
  hint: z.string().trim(),
  options: z.array(z.object({ label: z.string().trim().min(1), description: z.string().trim() })).max(6),
});
export type TailoredQuestion = z.infer<typeof tailoredQuestionSchema>;

export type Answer = { selected: string[]; text: string };
export type Draft = {
  id: string;
  subject: string;
  answers: Partial<Record<QuestionKey, Answer>>;
  tailored: Partial<Record<TailoredKey, TailoredQuestion>>;
};

export const MAX_SUBJECT = 100;
export const MAX_TEXT = 300;

// Most tailored options are labels from AI. These two are added by the app: nothing yet, and a bit of everything.
export const NONE = 'none';
export const EVERYTHING = 'everything';

type Rules = {
  pick: 'none' | 'one' | 'many';
  options?: readonly string[]; // left out when any language is possible
  alone?: typeof NONE | typeof EVERYTHING; // an option that can't be combined with others
  text?: 'free' | 'date';
  either?: boolean; // an option or a text, not both
  optional?: boolean;
};
const CORE_RULES: Record<CoreKey, Rules> = {
  goal: { pick: 'none', text: 'free', optional: true },
  level: { pick: 'one', options: ['overview', 'practical', 'deep'] },
  time: { pick: 'one', options: ['light', 'regular', 'intensive'], text: 'date' },
  style: { pick: 'many', options: ['practice', 'reading', 'video', 'examples', EVERYTHING], alone: EVERYTHING },
  language: { pick: 'one' },
};

export const questionRules = (key: QuestionKey, draft: Draft): Rules | null => {
  if (isCore(key)) return CORE_RULES[key];
  const tailored = draft.tailored[key];
  if (!tailored) return null;
  const labels = tailored.options.map((option) => option.label);
  if (labels.length === 0) return { pick: 'none', text: 'free', optional: true };
  if (key === 'country') return { pick: 'one', options: labels, text: 'free', either: true };
  const alone = key === 'knowledge' ? NONE : EVERYTHING;
  return { pick: 'many', options: [...labels, alone], alone, text: 'free' };
};

const isLanguage = (code: string) => {
  try {
    return /^[a-z]{2,3}$/.test(code) && new Intl.DisplayNames('en', { type: 'language', fallback: 'none' }).of(code) !== undefined;
  } catch {
    return false;
  }
};
const isDate = (text: string) => z.iso.date().safeParse(text).success;

const answerSchema = z.object({ selected: z.array(z.string()).max(10), text: z.string().trim().max(MAX_TEXT) });

// Null means the answer doesn't fit the question.
export const readAnswer = (rules: Rules, raw: unknown): Answer | null => {
  const parsed = answerSchema.safeParse(raw);
  if (!parsed.success) return null;
  const text = cleanText(parsed.data.text);
  const selected = [...new Set(parsed.data.selected)];
  if (!selected.every((value) => (rules.options ? rules.options.includes(value) : isLanguage(value)))) return null;
  if (selected.length > { none: 0, one: 1, many: 10 }[rules.pick]) return null;
  if (rules.alone && selected.length > 1 && selected.includes(rules.alone)) return null;
  if (text && (!rules.text || (rules.text === 'date' && !isDate(text)))) return null;
  if (text.length > MAX_TEXT || (rules.either && text && selected.length > 0)) return null; // cleaning can make a text longer
  const enough = selected.length > 0 || (rules.text === 'free' && text !== '');
  return enough || rules.optional ? { selected, text } : null;
};

// Country appears only if AI found that it matters for the subject.
export const questionKeys = (draft: Draft): QuestionKey[] =>
  [...CORE_QUESTIONS, ...TAILORED_QUESTIONS].filter((key) => key !== 'country' || draft.tailored.country);

export const nextQuestion = (draft: Draft) => questionKeys(draft).find((key) => !draft.answers[key]) ?? null;

export const countAnswered = (draft: Draft) => questionKeys(draft).filter((key) => draft.answers[key]).length;

// Everything the learner wrote in their own words. It's always judged together.
export const typedTexts = (draft: Draft) => ({
  goal: draft.answers.goal?.text,
  details: [...CORE_QUESTIONS, ...TAILORED_QUESTIONS] // always in the same order, so two drafts can be compared
    .filter((key) => key !== 'goal' && questionRules(key, draft)?.text !== 'date')
    .flatMap((key) => draft.answers[key]?.text || []),
});
