import type { Exercise, ExerciseOf } from '@/core/lessons/exercises';
import { ChoiceExercise } from './choice-exercise';
import { MultipleExercise } from './multiple-exercise';
import { OrderExercise } from './order-exercise';

export type ExerciseProps<E extends Exercise = Exercise> = {
  exercise: E;
  number: number;
  lastAnswer: unknown; // from an earlier visit
  save: (exerciseId: string, answer: unknown) => Promise<boolean>;
};

// One component per exercise type, like the blocks in block.tsx.
const exercises: { [Type in Exercise['type']]: (props: ExerciseProps<ExerciseOf<Type>>) => React.ReactNode } = {
  choice: ChoiceExercise,
  order: OrderExercise,
  multiple: MultipleExercise,
};

export const LessonExercise = (props: ExerciseProps) => {
  const Body = exercises[props.exercise.type] as (props: ExerciseProps) => React.ReactNode;
  return <Body {...props} />;
};
