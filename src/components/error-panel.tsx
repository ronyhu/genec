'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useTransition } from 'react';
import { Panel } from './panel';

const focusPage = () => {
  const target = document.querySelector<HTMLElement>('main h1') ?? document.querySelector('main');
  if (!target) return;
  target.tabIndex = -1; // lets a script focus it, but not the Tab key
  target.classList.add('outline-none');
  target.focus({ preventScroll: true });
};

// Stands in for a page that failed. It never shows the error itself, which is in the server log.
export const ErrorPanel = ({ retry }: { retry: () => void }) => {
  const t = useTranslations('error');
  const [pending, startTransition] = useTransition();
  const title = useRef<HTMLHeadingElement>(null);
  const retried = useRef(false);

  // The page that had the focus is gone, and so is the button after another failed try.
  // Moving to the title keeps the keyboard in place and tells a screen reader what happened.
  // When trying again works, this page disappears with the button, so the restored page's title gets the focus.
  useEffect(() => {
    title.current?.focus();
    return () => {
      if (retried.current && document.activeElement === document.body) focusPage();
    };
  }, []);

  const tryAgain = () => {
    retried.current = true;
    startTransition(retry);
  };

  return (
    <Panel>
      <title>{`${t('title')} | Genec`}</title>
      <div className="m-auto flex max-w-120 flex-col items-center gap-3 p-6 text-center">
        <h1 ref={title} tabIndex={-1} className="font-heading text-2xl font-semibold outline-none">{t('title')}</h1>
        <p className="text-base leading-relaxed text-pretty text-muted">{t('text')}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <button disabled={pending} onClick={tryAgain} className="min-h-11 rounded-[10px] bg-accent px-5.5 text-[15px] font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted">{t(pending ? 'retrying' : 'retry')}</button>
          {/* A full page load, not <Link>: it also works when the failed page is Home, or when the app in the browser is what broke. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="flex min-h-11 items-center rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold">{t('home')}</a>
        </div>
      </div>
    </Panel>
  );
};
