import { getTranslations } from 'next-intl/server';
import { CheckIcon } from '../icons';

export const FinishLesson = async ({ completed, finish }: { completed: boolean; finish: (completed: boolean) => Promise<void> }) => {
  const t = await getTranslations('lesson');
  return (
    <form action={finish.bind(null, !completed)} className="flex min-h-12 flex-wrap items-center gap-x-5 gap-y-2">
      <p role="status" className="flex items-center gap-2 text-[17px] font-semibold text-success empty:hidden">
        {completed && <><CheckIcon /><bdi>{t('finished')}</bdi></>}
      </p>
      <button className={completed
        ? 'min-h-11 text-[15px] text-muted underline underline-offset-4 hover:text-ink'
        : 'min-h-12 rounded-[10px] bg-accent px-6 text-base font-bold text-on-accent'}
      >
        <bdi>{t(completed ? 'unfinish' : 'finish')}</bdi>
      </button>
    </form>
  );
};
