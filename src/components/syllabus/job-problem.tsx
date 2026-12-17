'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { direction } from '@/i18n/locales';

// Work that failed: what happened, and what can be done about it. At the daily limit, trying again waits for the reset.
export const JobProblem = ({ text, waiting, retry, quick, children }: { text: string; waiting: boolean; retry: () => Promise<void>; quick?: () => Promise<void>; children?: React.ReactNode }) => {
  const t = useTranslations('syllabus');
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p className="max-w-prose text-base leading-relaxed"><bdi dir={direction(locale)}>{text}</bdi></p>
      <div className="flex flex-wrap gap-3">
        <button disabled={waiting || pending} onClick={() => startTransition(retry)} className="min-h-11 rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted">{t('retry')}</button>
        {quick && <button disabled={pending} aria-describedby="quick-hint" onClick={() => startTransition(quick)} className="min-h-11 rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold disabled:text-muted">{t('quick')}</button>}
        {children}
      </div>
      {quick && <p id="quick-hint" className="max-w-prose text-[15px] text-muted"><bdi>{t('quickHint')}</bdi></p>}
    </div>
  );
};
