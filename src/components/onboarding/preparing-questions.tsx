'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';

const SLOW = 10_000; // after this many milliseconds, we also offer the general questions

type Props = { wait: (restart: boolean) => Promise<'ready' | 'working' | 'failed'>; askGeneral: () => Promise<void> };

// Shown only when someone answers faster than Gemini writes.
export const PreparingQuestions = ({ wait, askGeneral }: Props) => {
  const t = useTranslations('onboarding.preparing');
  const [state, setState] = useState<'working' | 'slow' | 'failed'>('working');
  const [round, setRound] = useState(1);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    const keepAsking = async () => {
      const started = Date.now();
      for (let first = true; active; first = false) {
        const result = await wait(first).catch(() => 'failed' as const);
        if (!active || result === 'ready') return; // when ready, the page refreshes and shows the question
        if (result === 'failed') return setState('failed');
        if (Date.now() - started > SLOW) setState('slow');
      }
    };
    void keepAsking();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each round
  }, [round]);

  const retry = () => {
    setState('working');
    setRound(round + 1);
  };
  const general = (
    <button disabled={pending} onClick={() => startTransition(askGeneral)} className="min-h-11 rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold disabled:text-muted">{t('general')}</button>
  );

  return (
    <div role="status" className="flex flex-1 flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
      {state === 'failed' ? (
        <>
          <p className="max-w-prose text-base leading-relaxed">{t('failed')}</p>
          <div className="flex flex-wrap gap-3">
            <button onClick={retry} className="min-h-11 rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent">{t('retry')}</button>
            {general}
          </div>
        </>
      ) : (
        <>
          <p className="max-w-prose text-base">{t(state === 'slow' ? 'slow' : 'wait')}</p>
          {state === 'slow' && <div>{general}</div>}
          <div aria-hidden="true" className="grid max-w-184 gap-3 motion-safe:animate-pulse sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => <div key={index} className="h-20 rounded-[14px] border border-line bg-panel/60" />)}
          </div>
        </>
      )}
    </div>
  );
};
