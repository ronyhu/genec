import { getLocale, getTranslations } from 'next-intl/server';
import { direction } from '@/i18n/locales';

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
      {/* The text can start with "Gemini", and then the browser would guess the wrong direction. */}
      <p className="max-w-prose text-base leading-relaxed"><bdi dir={direction(await getLocale())}>{text}</bdi></p>
      <p className="max-w-prose text-[15px] text-muted"><bdi>{t('canLeave')}</bdi></p>
    </div>
  );
};
