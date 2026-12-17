'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { checkAnswer, type ExerciseOf } from '@/core/lessons/exercises';
import { CheckIcon, CrossIcon } from '../icons';
import type { ExerciseProps } from './exercise';
import { RichText } from './rich-text';

type Picking = { picked: (number | null)[]; checked: boolean; done: boolean; toggle: (index: number) => void };

// The frame of exercises where you choose several things and then press "Check". Each type draws its own rows.
export const CheckedExercise = ({ exercise, number, lastAnswer, save, hint, keepPlaces, isReady, progress, explainWrong, children }: ExerciseProps<ExerciseOf<'order' | 'multiple'>> & {
  hint: string;
  keepPlaces?: boolean; // taking one out leaves its place empty, so the others keep theirs
  isReady: (picked: number[]) => boolean;
  progress?: (picked: number[]) => string; // what a screen reader hears after each choice, when the pressed state isn't enough
  explainWrong: (picked: number[]) => string;
  children: (picking: Picking) => React.ReactNode;
}) => {
  const t = useTranslations('lesson');
  const id = useId();
  const answered = checkAnswer(exercise, lastAnswer) !== null;
  const [picked, setPicked] = useState<(number | null)[]>(answered ? (lastAnswer as number[]) : []);
  const answer = picked.filter((index) => index !== null);
  // `attempt` counts the changes and checks. Only the latest check may report a failure: an earlier one belongs to an answer that's gone.
  const [{ checked, failed, attempt }, setResult] = useState({ checked: answered, failed: false, attempt: 0 });
  const done = checked && checkAnswer(exercise, answer)?.correct === true;

  // The button disappears after the right answer, so the focus moves to the result. That also reads it aloud.
  const result = useRef<HTMLParagraphElement>(null);
  const solvedNow = useRef(false);
  useEffect(() => {
    if (done && !failed && solvedNow.current) {
      solvedNow.current = false;
      result.current?.focus({ preventScroll: true });
    }
  }, [done, failed]);

  // A new choice fills the first empty place.
  const toggle = (index: number) => {
    const place = picked.indexOf(index);
    const empty = picked.indexOf(null);
    if (place !== -1) setPicked(keepPlaces ? picked.map((other) => (other === index ? null : other)) : picked.filter((other) => other !== index));
    else setPicked(empty === -1 ? [...picked, index] : picked.map((other, at) => (at === empty ? index : other)));
    setResult({ checked: false, failed: false, attempt: attempt + 1 });
  };

  // Shows the result right away and saves in the background.
  const check = async () => {
    if (checked && !failed) return; // the same answer is already saved
    const thisCheck = attempt + 1;
    solvedNow.current = checkAnswer(exercise, answer)?.correct === true;
    setResult({ checked: true, failed: false, attempt: thisCheck });
    const saved = await save(exercise.id, answer).catch(() => false);
    setResult((now) => (now.attempt === thisCheck ? { ...now, failed: !saved } : now));
  };

  return (
    <div role="group" aria-labelledby={`${id}-question`} aria-describedby={`${id}-hint`} className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 shadow-raised sm:p-6">
      <div className="flex flex-col gap-1">
        <span className="text-sm text-muted"><bdi>{t('question', { number })}</bdi></span>
        <h3 id={`${id}-question`} className="text-[17px] leading-relaxed font-semibold text-pretty"><RichText>{exercise.question}</RichText></h3>
        <p id={`${id}-hint`} className="text-[15px] leading-normal text-muted"><bdi>{hint}</bdi></p>
      </div>
      <div className="flex flex-col gap-2">{children({ picked, checked, done, toggle })}</div>
      <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2">
        {/* After a failed save it stays, also when the answer is right, so saving can be tried again. */}
        {(!done || failed) && (
          <button type="button" disabled={!isReady(answer)} onClick={check} className="min-h-12 shrink-0 rounded-[10px] bg-accent px-6 text-base font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted">
            <bdi>{t('check')}</bdi>
          </button>
        )}
        {done && (
          <p ref={result} tabIndex={-1} className="min-w-0 flex-1 basis-60 text-base leading-relaxed outline-none">
            <strong className="text-success"><bdi>{t('correct')}</bdi></strong> <RichText>{exercise.explanation}</RichText>
          </p>
        )}
        <p role="status" className={done ? 'sr-only' : 'min-w-0 flex-1 basis-60 text-base leading-relaxed text-accent-ink'}>
          {!done && (checked
            ? <bdi>{explainWrong(answer)}</bdi>
            : progress && answer.length > 0 && <span className="sr-only">{progress(answer)}</span>)}
        </p>
      </div>
      {failed && <p role="alert" className="text-sm text-muted"><bdi>{t('changeNotSaved')}</bdi></p>}
    </div>
  );
};

// One thing to choose. `verdict` is the result after a check, and `state` says it in words for a screen reader.
export const AnswerRow = ({ on, verdict, state, showIcon, locked, mark, onClick, children }: {
  on: boolean;
  verdict: 'right' | 'wrong' | null;
  state: string;
  showIcon?: boolean; // when the mark at the start doesn't already show the result without color
  locked: boolean;
  mark: React.ReactNode;
  onClick: () => void;
  children: string;
}) => {
  const look = verdict === 'right' ? 'border-success bg-success-soft' : verdict === 'wrong' ? 'border-accent-ink' : on ? 'border-muted' : 'border-line';
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={locked}
      onClick={onClick}
      className={`flex min-h-12 w-full items-center gap-3 rounded-xl border-[1.5px] px-4 py-2.5 text-start text-base leading-normal ${look} ${locked || on ? '' : 'hover:border-line-strong hover:bg-soft/50'}`}
    >
      {mark}
      <span className="min-w-0 flex-1 wrap-anywhere"><RichText>{children}</RichText></span>
      {verdict && <span className="sr-only"> (<bdi>{state}</bdi>)</span>}
      {verdict && showIcon && <span className={verdict === 'right' ? 'text-success' : 'text-accent-ink'}><VerdictIcon verdict={verdict} /></span>}
    </button>
  );
};

export const VerdictIcon = ({ verdict }: { verdict: 'right' | 'wrong' }) => (verdict === 'right' ? <CheckIcon /> : <CrossIcon />);

// The colors of the circle or box at the start of a row.
export const markLook = (on: boolean, verdict: 'right' | 'wrong' | null) =>
  verdict === 'right' ? 'border-success text-success' : verdict === 'wrong' ? 'border-accent-ink text-accent-ink' : on ? 'border-muted bg-soft-strong' : 'border-muted';
