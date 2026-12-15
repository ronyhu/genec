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

export const exerciseSchema = z.discriminatedUnion('type', [choiceExercise]);
export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseOf<Type extends Exercise['type']> = Extract<Exercise, { type: Type }>;
