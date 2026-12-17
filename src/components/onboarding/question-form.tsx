'use client';

import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import type { Problem } from '@/app/new/actions';
import { MAX_TEXT, type Answer } from '@/core/onboarding';
import { isolate } from '@/core/text';
import { CheckIcon } from '../icons';
import type { Option, QuestionView } from './describe-question';

export const QuestionForm = ({ question, answer, subject, back, save }: {
  question: QuestionView;
  answer?: Answer;
  subject: string;
  back: string;
  save: (answer: Answer) => Promise<Problem>;
}) => {
  const t = useTranslations('onboarding');
  const [selected, setSelected] = useState(answer?.selected ?? []);
  const [text, setText] = useState(answer?.text ?? '');
  const [problem, setProblem] = useState<Problem | 'failed' | null>(null);
  const [saving, startSaving] = useTransition();
  const { pick, options, otherLanguages, alone, either, textKind, textLabel, optional, examples } = question;
  const typedText = text.trim();
  const complete = optional || selected.length > 0 || (textKind === 'free' && typedText !== '');

  const toggle = (value: string) => {
    setProblem(null);
    if (either) setText('');
    if (pick === 'one') return setSelected([value]);
    if (selected.includes(value)) return setSelected(selected.filter((other) => other !== value));
    setSelected(value === alone ? [value] : [...selected.filter((other) => other !== alone), value]);
  };
  const type = (value: string) => {
    setProblem(null);
    setText(value);
    if (either && value.trim()) setSelected([]);
  };
  const submit = (answerText: string) => {
    if (!complete || saving) return;
    startSaving(async () => {
      try {
        const result = await save({ selected, text: answerText });
        if (result) setProblem(result); // nothing comes back when we move to the next page
      } catch (error) {
        unstable_rethrow(error); // moving to the next page arrives here too, and isn't a failure
        setProblem('failed');
      }
    });
  };

  const otherLanguage = otherLanguages?.some(({ value }) => value === selected[0]) ? selected[0] : '';
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(typedText);
      }}
      className="flex flex-1 flex-col"
    >
      <div className="flex w-full max-w-200 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {options.length > 0 && (
          <div role={pick === 'one' ? 'radiogroup' : 'group'} aria-label={question.title} className="grid gap-3 sm:grid-cols-2">
            {options.map((option) => (
              <Choice key={option.value} option={option} single={pick === 'one'} wide={option.value === alone} checked={selected.includes(option.value)} onChange={() => toggle(option.value)} />
            ))}
          </div>
        )}
        {otherLanguages && (
          <label className="flex flex-col gap-2 text-[15px] font-semibold">
            {t('otherLanguage')}
            <select
              value={otherLanguage}
              onChange={(event) => setSelected(event.target.value ? [event.target.value] : [])}
              className="h-12 max-w-80 rounded-xl border border-line-strong bg-panel px-3 text-base font-normal"
            >
              <option value="">{t('chooseLanguage')}</option>
              {otherLanguages.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
        {textKind === 'date' && (
          <label className="flex flex-col gap-2 text-[15px] font-semibold">
            {textLabel}
            <input type="date" value={text} onChange={(event) => type(event.target.value)} className="h-12 w-56 max-w-full rounded-xl border border-line-strong bg-panel px-3 text-base font-normal" />
          </label>
        )}
        {textKind === 'free' && (
          <div className="flex flex-col gap-2">
            <label htmlFor="answer-text" className="text-[15px] font-semibold">{textLabel}</label>
            <textarea
              id="answer-text"
              rows={options.length ? 2 : 3}
              maxLength={MAX_TEXT}
              value={text}
              dir={text ? 'auto' : undefined}
              aria-invalid={problem !== null}
              aria-describedby="answer-privacy answer-problem"
              onChange={(event) => type(event.target.value)}
              className="resize-none rtl:text-right rounded-xl border border-line-strong bg-panel px-4 py-3 text-base leading-relaxed outline-none focus:border-accent-ink focus:ring-4 focus:ring-accent/25"
            />
            <p id="answer-privacy" className="text-sm text-pretty text-muted">{t('privacy')}</p>
          </div>
        )}
        <div id="answer-problem" role="alert" className="empty:hidden">
          {problem && (
            <div className="flex flex-col gap-1 rounded-xl border border-accent-ink bg-panel p-4">
              <p className="font-semibold">{t(`problems.${problem}.title`, { subject: isolate(subject) })}</p>
              <p className="text-[15px] leading-relaxed text-pretty text-muted">{t(`problems.${problem}.text`)}</p>
              {problem === 'repeat' && (
                <button type="button" disabled={saving} onClick={() => submit('')} className="min-h-11 self-start text-[15px] font-semibold text-accent-ink underline underline-offset-4">{t('withoutGoal')}</button>
              )}
            </div>
          )}
        </div>
        {examples.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-[15px] text-muted">{t('examples.title')}</p>
            <div className="flex flex-wrap gap-2">
              {examples.map((example) => (
                <button key={example} type="button" onClick={() => type(example)} className="min-h-11 rounded-full border border-line bg-panel px-4 py-1.5 text-start text-[15px] hover:border-line-strong lg:min-h-9">
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-4 sm:px-6 lg:sticky lg:bottom-0 lg:bg-panel/85 lg:px-8 lg:backdrop-blur-lg">
        <Link href={back} className="-ms-3 flex min-h-11 items-center rounded-[10px] px-3 text-[15px] font-semibold text-muted hover:bg-soft hover:text-ink">{t('back')}</Link>
        <button disabled={!complete || saving} className="min-h-11 rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted">
          {saving ? t('saving') : optional && !typedText ? t('skip') : t('next')}
        </button>
      </div>
    </form>
  );
};

// A real radio button or checkbox, so the keyboard and screen readers work as expected.
const Choice = ({ option, single, wide, checked, onChange }: { option: Option; single: boolean; wide: boolean; checked: boolean; onChange: () => void }) => (
  <label
    className={`relative flex cursor-pointer items-start gap-3 rounded-[14px] border-[1.5px] bg-panel p-4 shadow-raised has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-ink ${checked ? 'border-accent-ink' : 'border-line hover:border-line-strong'} ${wide ? 'sm:col-span-2' : ''}`}
  >
    <input type={single ? 'radio' : 'checkbox'} name="answer" checked={checked} onChange={onChange} className="absolute size-px opacity-0" />
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-base font-semibold">{option.label}</span>
      {option.description && <span className="text-[15px] leading-normal text-pretty text-muted">{option.description}</span>}
    </span>
    <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center ${single ? 'rounded-full' : 'rounded-md'} ${checked ? 'bg-accent text-on-accent' : 'border-[1.5px] border-line-strong'}`}>
      {checked && <CheckIcon />}
    </span>
  </label>
);
