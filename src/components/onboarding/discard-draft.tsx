'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { TrashIcon } from '../icons';

export const DiscardDraft = ({ discard }: { discard: () => Promise<void> }) => {
  const t = useTranslations('onboarding.discard');
  const [pending, startTransition] = useTransition();
  return (
    <>
      <button popoverTarget="discard" className="flex min-h-11 shrink-0 items-center gap-3 rounded-[10px] px-3 text-sm text-muted hover:bg-selected hover:text-ink lg:min-h-10 lg:self-start">
        <TrashIcon />
        <span className="sr-only lg:not-sr-only">{t('button')}</span>
      </button>
      <div
        id="discard"
        popover="auto"
        role="dialog"
        aria-label={t('title')}
        className="m-auto w-88 max-w-[calc(100vw-24px)] rounded-2xl border border-line bg-panel p-5 text-ink shadow-popover backdrop:bg-ink/25"
      >
        <p className="font-heading text-lg font-semibold">{t('title')}</p>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">{t('text')}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button disabled={pending} onClick={() => startTransition(discard)} className="min-h-11 rounded-[10px] bg-accent px-5 text-[15px] font-bold text-on-accent">{t('confirm')}</button>
          <button popoverTarget="discard" popoverTargetAction="hide" className="min-h-11 rounded-[10px] px-4 text-[15px] font-semibold hover:bg-soft">{t('cancel')}</button>
        </div>
      </div>
    </>
  );
};
