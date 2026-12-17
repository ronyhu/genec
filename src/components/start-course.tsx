'use client';

import { unstable_rethrow } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import type { SubjectProblem } from '@/app/new/actions';
import { MAX_SUBJECT } from '@/core/onboarding';
import { isolate } from '@/core/text';

// Compact: one line without suggestions, for people who already have courses.
export const StartCourse = ({ label, compact, start }: { label: string; compact?: boolean; start: (subject: string, suggested?: boolean) => Promise<SubjectProblem> }) => {
  const t = useTranslations('home');
  const [subject, setSubject] = useState('');
  const [problem, setProblem] = useState<SubjectProblem | { problem: 'failed'; suggestions: [] } | null>(null);
  const [asked, setAsked] = useState<string>(); // the subject we asked to narrow down
  const kind = problem?.problem;
  const suggestions = problem?.suggestions ?? [];
  const [starting, startTransition] = useTransition();
  const ideas = [t('ideas.python'), t('ideas.architecture'), t('ideas.stocks'), t('ideas.photography')];

  const change = (value: string) => {
    setSubject(value);
    setProblem(null);
  };
  const submit = (value: string, suggested = false) => {
    if (starting) return;
    startTransition(async () => {
      try {
        const result = await start(value, suggested);
        setProblem(result);
        setAsked(value);
      } catch (error) {
        unstable_rethrow(error); // moving to the first question arrives here too, and isn't a failure
        setProblem({ problem: 'failed', suggestions: [] });
      }
    });
  };

  return (
    <form
      className={`flex flex-col gap-3 ${compact ? 'lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-5 lg:gap-y-0' : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        submit(subject);
      }}
    >
      <div role="alert" className={`basis-full empty:-mb-3 ${compact ? 'lg:mb-3 lg:empty:mb-0' : ''}`}>
        {kind === 'too_broad' || kind === 'not_a_subject' ? (
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4 shadow-raised">
            <div>
              <p className="font-semibold"><bdi>{t(`narrow.${kind}.title`, { subject: isolate(asked ?? '') })}</bdi></p>
              <p className="text-[15px] text-muted">{t(`narrow.${kind}.${suggestions.length ? 'text' : 'alone'}`)}</p>
            </div>
            <div className="flex flex-wrap gap-2 empty:hidden">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={starting}
                  onClick={() => {
                    setSubject(suggestion);
                    submit(suggestion, true);
                  }}
                  className="min-h-11 rounded-full border border-line-strong bg-panel px-4 text-[15px] hover:border-accent-ink disabled:text-muted lg:min-h-9"
                >
                  <bdi>{suggestion}</bdi>
                </button>
              ))}
            </div>
          </div>
        ) : kind && <p className="text-[15px] text-accent-ink">{t(`problems.${kind}`)}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label htmlFor="subject" className="text-[15px] font-semibold">{label}</label>
        {!compact && (
          <div className="flex flex-wrap gap-2">
            {ideas.map((idea) => (
              <button key={idea} type="button" onClick={() => change(idea)} className="min-h-11 rounded-full border border-line bg-panel px-4 text-[15px] hover:border-line-strong lg:min-h-9">
                {idea}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex h-14 shrink-0 items-center gap-2 lg:flex-auto rounded-[14px] border border-line-strong bg-panel ps-4 pe-1.5 shadow-raised focus-within:border-accent-ink focus-within:ring-4 focus-within:ring-accent/25">
        <input
          id="subject"
          value={subject}
          dir={subject ? 'auto' : undefined}
          maxLength={MAX_SUBJECT}
          onChange={(event) => change(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none rtl:text-right"
        />
        <button
          disabled={!subject.trim() || starting}
          className="h-11 rounded-[10px] bg-accent px-5.5 text-[15px] font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted"
        >
          {t(starting ? 'starting' : 'start')}
        </button>
      </div>
    </form>
  );
};
