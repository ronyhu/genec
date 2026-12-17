'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';

// Work that failed: what happened, and what can be done about it. At the daily limit, trying again waits for the reset.
export const JobProblem = ({ text, waiting, retry, children }: { text: string; waiting: boolean; retry: () => Promise<void>; children?: React.ReactNode }) => {
  const t = useTranslations('syllabus');
  const [pending, startTransition] = useTransition();
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <p className="max-w-prose text-base leading-relaxed"><bdi>{text}</bdi></p>
      <div className="flex flex-wrap gap-3">
        <button disabled={waiting || pending} onClick={() => startTransition(retry)} className="min-h-11 rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted">{t('retry')}</button>
        {children}
      </div>
    </div>
  );
};
