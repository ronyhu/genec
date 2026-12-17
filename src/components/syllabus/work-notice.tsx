import { getLocale, getTranslations } from 'next-intl/server';
import type { Pace } from '@/db/jobs';
import { direction } from '@/i18n/locales';

// Work that goes on by itself. It says the same between tries and during them, so nothing looks as if it stopped.
// The moving dot leaves only when nobody works on it. When we really gave up, JobProblem is shown instead, with buttons.
export const WorkNotice = async ({ pace, title }: { pace: Pace; title?: string }) => {
  const t = await getTranslations('syllabus.building');
  const dir = direction(await getLocale()); // a text can start with "Gemini", and then the browser would guess the wrong direction
  const heading = pace === 'slow' ? t('slow') : pace === 'paused' ? t('pausedTitle') : title;
  const text = { normal: null, late: t('late'), slow: t('canLeave'), paused: t('paused') }[pace];
  return (
    <div className="flex max-w-200 flex-col gap-1.5 rounded-xl border border-dashed border-line-strong bg-panel p-4">
      {heading && (
        <p className="flex items-center gap-2.5 font-heading text-lg font-semibold">
          <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${pace === 'paused' ? 'bg-line-strong' : 'bg-accent motion-safe:animate-pulse'}`} />
          <bdi dir={dir}>{heading}</bdi>
        </p>
      )}
      {text && <p className="max-w-prose text-base leading-relaxed"><bdi dir={dir}>{text}</bdi></p>}
      {pace === 'slow' && <p className="max-w-prose text-sm text-muted"><bdi dir={dir}>{t('reason')}</bdi></p>}
    </div>
  );
};
