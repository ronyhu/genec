'use client';

// Runs in the browser, because it reacts to clicks. The rest of the lesson is plain HTML from the server.
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ExerciseOf } from '@/core/lessons/exercises';
import { CheckIcon, CrossIcon } from '../icons';
import { RichText } from './rich-text';

export const ChoiceExercise = ({ exercise, number }: { exercise: ExerciseOf<'choice'>; number: number }) => {
  const t = useTranslations('lesson');
  const [picked, setPicked] = useState<number | null>(null); // saved to the database in step 3
  const correct = picked === exercise.correctOption;
  return (
    <div role="group" aria-labelledby={`question-${exercise.id}`} className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 shadow-raised sm:p-6">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted">{t('question', { number })}</span>
        <h3 id={`question-${exercise.id}`} className="text-[17px] leading-relaxed font-semibold text-pretty"><RichText>{exercise.question}</RichText></h3>
      </div>
      <div className="flex flex-col gap-2">
        {exercise.options.map((option, index) => {
          const selected = picked === index;
          const look = !selected ? 'border-line hover:border-line-strong hover:bg-soft/50' : correct ? 'border-success bg-success-soft' : 'border-accent-ink';
          return (
            <button
              key={index}
              aria-pressed={selected}
              onClick={() => setPicked(index)}
              className={`flex min-h-12 items-center gap-3 rounded-xl border-[1.5px] px-4 py-2.5 text-start text-base leading-normal ${look}`}
            >
              <span className="min-w-0 flex-1"><RichText>{option}</RichText></span>
              {selected && <span className={correct ? 'text-success' : 'text-accent-ink'}>{correct ? <CheckIcon /> : <CrossIcon />}</span>}
            </button>
          );
        })}
      </div>
      <div role="status" className="text-base leading-relaxed empty:hidden">
        {picked !== null && (correct
          ? <><strong className="text-success"><bdi>{t('correct')}</bdi></strong> <RichText>{exercise.explanation}</RichText></>
          : <span className="text-accent-ink"><bdi>{t('tryAgain')}</bdi></span>)}
      </div>
    </div>
  );
};
