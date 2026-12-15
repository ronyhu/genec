import type { Exercise, ExerciseOf } from '@/core/lessons/exercises';
import { ChoiceExercise } from './choice-exercise';

// One component per exercise type, like the blocks in block.tsx.
const exercises: { [Type in Exercise['type']]: (props: { exercise: ExerciseOf<Type>; number: number }) => React.ReactNode } = {
  choice: ChoiceExercise,
};

export const LessonExercise = ({ exercise, number }: { exercise: Exercise; number: number }) => {
  const Body = exercises[exercise.type];
  return <Body exercise={exercise} number={number} />;
};
