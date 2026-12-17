'use client';

// Runs in the browser, so a failed save shows a message here instead of replacing the lesson with the error page.
import { unstable_rethrow } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { CheckIcon } from '../icons';

export const FinishLesson = ({ completed, finish }: { completed: boolean; finish: (completed: boolean) => Promise<void> }) => {
  const t = useTranslations('lesson');
  const [failed, save, saving] = useActionState(async () => {
    try {
      await finish(!completed);
      return false;
    } catch (error) {
      unstable_rethrow(error); // a redirect or "not found" arrives here too, and isn't a failure
      return true;
    }
  }, false);
  return (
    <form action={save} className="flex min-h-12 flex-wrap items-center gap-x-5 gap-y-2">
      <p role="status" className="flex items-center gap-2 text-[17px] font-semibold text-success empty:hidden">
        {completed && <><CheckIcon /><bdi>{t('finished')}</bdi></>}
      </p>
      <button className={completed
        ? 'min-h-11 text-[15px] text-muted underline underline-offset-4 hover:text-ink'
        : 'min-h-12 rounded-[10px] bg-accent px-6 text-base font-bold text-on-accent'}
      >
        <bdi>{t(completed ? 'unfinish' : 'finish')}</bdi>
      </button>
      {/* Hidden while saving, so a screen reader announces a second failure too. */}
      {failed && !saving && <p role="alert" className="text-sm text-muted"><bdi>{t('changeNotSaved')}</bdi></p>}
    </form>
  );
};
