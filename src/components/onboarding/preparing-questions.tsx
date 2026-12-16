'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';

// Shown only when someone answers faster than Gemini writes.
export const PreparingQuestions = ({ wait, askGeneral }: { wait: () => Promise<boolean>; askGeneral: () => Promise<void> }) => {
  const t = useTranslations('onboarding.preparing');
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const prepare = () => {
    setFailed(false);
    startTransition(async () => {
      const ready = await wait().catch(() => false);
      if (!ready) setFailed(true);
    });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- once, when the page opens
  useEffect(prepare, []);

  return (
    <div role="status" className="flex flex-1 flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
      {failed && !pending ? (
        <>
          <p className="max-w-prose text-base leading-relaxed">{t('failed')}</p>
          <div className="flex flex-wrap gap-3">
            <button onClick={prepare} className="min-h-11 rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent">{t('retry')}</button>
            <button onClick={() => startTransition(askGeneral)} className="min-h-11 rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold">{t('general')}</button>
          </div>
        </>
      ) : (
        <>
          <p className="text-base">{t('wait')}</p>
          <div aria-hidden="true" className="grid max-w-184 gap-3 motion-safe:animate-pulse sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => <div key={index} className="h-20 rounded-[14px] border border-line bg-panel/60" />)}
          </div>
        </>
      )}
    </div>
  );
};
