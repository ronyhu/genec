// Exercises are kept apart from blocks because each answer will be saved and linked to its exercise.
// New types are added the same way as blocks, with a component in components/lesson/exercise.tsx.
import { z } from 'zod';

const choiceExercise = z
  .object({
    type: z.literal('choice'),
    id: z.string().min(1),
    question: z.string().min(1),
    options: z.array(z.string().min(1)).min(2),
    correctOption: z.int().nonnegative(),
    explanation: z.string().min(1),
  })
  .refine((exercise) => exercise.correctOption < exercise.options.length, 'The correct option does not exist');

const isDistinct = (values: unknown[]) => new Set(values).size === values.length;

// Put steps in order. They are saved in the correct order, and shown in the one from shownOrder.
const orderExercise = z.object({
  type: z.literal('order'),
  id: z.string().min(1),
  question: z.string().min(1),
  steps: z.array(z.string().trim().min(1)).min(3).max(6).refine(isDistinct, 'A step appears twice'),
  explanation: z.string().min(1),
});

// Choose everything that's right.
const multipleExercise = z
  .object({
    type: z.literal('multiple'),
    id: z.string().min(1),
    question: z.string().min(1),
    options: z.array(z.string().min(1)).min(3),
    correctOptions: z.array(z.int().nonnegative()).min(2).refine(isDistinct, 'A correct option appears twice'),
    explanation: z.string().min(1),
  })
  .refine(({ options, correctOptions }) => correctOptions.every((option) => option < options.length), 'A correct option does not exist')
  .refine(({ options, correctOptions }) => correctOptions.length < options.length, 'At least one option must be wrong');

export const exerciseSchema = z.discriminatedUnion('type', [choiceExercise, orderExercise, multipleExercise]);
export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseOf<Type extends Exercise['type']> = Extract<Exercise, { type: Type }>;

// A list of different positions, each from 0 up to `count`.
const isIndexList = (answer: unknown, count: number): answer is number[] =>
  Array.isArray(answer) && isDistinct(answer) && [...answer].every((index) => Number.isInteger(index) && index >= 0 && index < count);

// How each type reads and checks an answer. Null means it isn't a valid answer to this exercise.
const checks: { [Type in Exercise['type']]: (exercise: ExerciseOf<Type>, answer: unknown) => { correct: boolean } | null } = {
  // The answer is the index of the chosen option.
  choice: (exercise, answer) =>
    typeof answer === 'number' && answer in exercise.options ? { correct: answer === exercise.correctOption } : null,
  // The answer is the indexes of all the steps, in the order they were chosen.
  order: ({ steps }, answer) =>
    isIndexList(answer, steps.length) && answer.length === steps.length ? { correct: answer.every((step, place) => step === place) } : null,
  // The answer is the indexes of the chosen options, in any order.
  multiple: ({ options, correctOptions }, answer) =>
    isIndexList(answer, options.length) && answer.length > 0
      ? { correct: answer.length === correctOptions.length && answer.every((option) => correctOptions.includes(option)) }
      : null,
};

export const checkAnswer = (exercise: Exercise, answer: unknown) =>
  (checks[exercise.type] as (exercise: Exercise, answer: unknown) => { correct: boolean } | null)(exercise, answer);

// A simple hash (FNV-1a): the same text always gives the same number. The last lines mix it once more,
// because similar texts would otherwise get similar numbers, and most exercises the same few orders.
const hash = (text: string) => {
  let value = 0x811c9dc5;
  for (const letter of text) value = Math.imul(value ^ letter.codePointAt(0)!, 0x01000193) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return (value ^ (value >>> 16)) >>> 0;
};

// The steps as they're first shown: scrambled, but the same on the server, in the browser and on every visit. Never already correct.
export const shownOrder = ({ id, steps }: Pick<ExerciseOf<'order'>, 'id' | 'steps'>) => {
  const order = steps.map((_, step) => step).sort((a, b) => hash(`${a} ${id}`) - hash(`${b} ${id}`) || a - b);
  return order.every((step, place) => step === place) ? [...order.slice(1), order[0]] : order;
};
