import { getTranslations } from 'next-intl/server';

// Between two tries nothing moves on the screen, so this says that the work isn't over and nobody has to do anything.
// When we really gave up, JobProblem is shown instead, with buttons.
export const WaitingNotice = async ({ text }: { text: string }) => {
  const t = await getTranslations('syllabus.building');
  return (
    <div className="flex max-w-200 flex-col gap-1.5 rounded-xl border border-dashed border-line-strong bg-panel p-4">
      <p className="flex items-center gap-2.5 font-heading text-lg font-semibold">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-accent motion-safe:animate-pulse" />
        <bdi>{t('waiting')}</bdi>
      </p>
      <p className="max-w-prose text-base leading-relaxed"><bdi>{text}</bdi></p>
      <p className="max-w-prose text-[15px] text-muted"><bdi>{t('canLeave')}</bdi></p>
    </div>
  );
};
