'use client';

import { useTranslations } from 'next-intl';
import type { ExerciseOf } from '@/core/lessons/exercises';
import { CheckIcon } from '../icons';
import { AnswerRow, CheckedExercise, markLook, VerdictIcon } from './checked-exercise';
import type { ExerciseProps } from './exercise';

// Choose everything that's right. A check never shows which answers are missing.
export const MultipleExercise = (props: ExerciseProps<ExerciseOf<'multiple'>>) => {
  const t = useTranslations('lesson.multiple');
  const { options, correctOptions } = props.exercise;
  const isRight = (option: number) => correctOptions.includes(option);
  return (
    <CheckedExercise
      {...props}
      hint={t('hint')}
      isReady={(picked) => picked.length > 0}
      explainWrong={(picked) => (picked.every(isRight) ? t('missing', { count: correctOptions.length - picked.length }) : t('wrong'))}
    >
      {({ picked, checked, done, toggle }) => options.map((option, index) => {
        const on = picked.includes(index);
        const verdict = checked && on ? (isRight(index) ? 'right' : 'wrong') : null;
        return (
          <AnswerRow
            key={index}
            on={on}
            verdict={verdict}
            state={t(verdict === 'right' ? 'fits' : 'doesNotFit')}
            locked={done}
            onClick={() => toggle(index)}
            mark={<span className={`grid size-6 shrink-0 place-items-center rounded-md border-[1.5px] ${markLook(on, verdict)}`}>{verdict ? <VerdictIcon verdict={verdict} /> : on && <CheckIcon />}</span>}
          >
            {option}
          </AnswerRow>
        );
      })}
    </CheckedExercise>
  );
};
