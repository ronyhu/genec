'use client';

import { useTranslations } from 'next-intl';
import { shownOrder, type ExerciseOf } from '@/core/lessons/exercises';
import { AnswerRow, CheckedExercise, markLook } from './checked-exercise';
import type { ExerciseProps } from './exercise';

// Put steps in order: each click gives a step the first free number. The picked list holds the steps by place.
export const OrderExercise = (props: ExerciseProps<ExerciseOf<'order'>>) => {
  const t = useTranslations('lesson.order');
  const { steps } = props.exercise;
  const total = steps.length;
  const countInPlace = (picked: number[]) => picked.filter((step, place) => step === place).length;
  return (
    <CheckedExercise
      {...props}
      hint={t('hint')}
      keepPlaces
      isReady={(picked) => picked.length === total}
      progress={(picked) => t('picked', { count: picked.length, total })}
      explainWrong={(picked) => t('wrong', { right: countInPlace(picked), total })}
    >
      {({ picked, checked, done, toggle }) => (done ? steps.map((_, step) => step) : shownOrder(props.exercise)).map((step) => {
        const place = picked.indexOf(step);
        const on = place !== -1;
        const verdict = checked ? (place === step ? 'right' : 'wrong') : null;
        return (
          <AnswerRow
            key={step}
            on={on}
            verdict={verdict}
            state={t(verdict === 'right' ? 'inPlace' : 'notInPlace')}
            showIcon
            locked={done}
            onClick={() => toggle(step)}
            mark={<span className={`grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] text-[15px] font-bold ${on ? '' : 'border-dashed'} ${markLook(on, verdict)}`}>{on && place + 1}</span>}
          >
            {steps[step]}
          </AnswerRow>
        );
      })}
    </CheckedExercise>
  );
};
