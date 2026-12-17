import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { countAnswered, questionKeys, type Draft } from '@/core/onboarding';
import { ChevronIcon } from '../icons';
import { CourseMenu } from './course-menu';

// A course that is still being set up. Dashed, like everything that isn't written yet.
export const DraftCard = async ({ draft, syllabus }: { draft: Draft; syllabus?: 'building' | 'failed' | 'ready' }) => {
  const t = await getTranslations('home.draft');
  const answered = countAnswered(draft);
  const total = questionKeys(draft).length;
  return (
    <article className="relative flex flex-col gap-1.5 rounded-[14px] border border-dashed border-line-strong bg-panel/60 p-5 transition hover:border-accent-ink has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent-ink">
      <p className="text-sm text-muted">{t('label')}</p>
      <h2 className="font-heading text-lg leading-snug font-semibold text-balance wrap-anywhere">
        <Link href={`/new/${draft.id}${syllabus ? '/syllabus' : ''}`} className="outline-none after:absolute after:inset-0"><bdi>{draft.subject}</bdi></Link>
      </h2>
      {/* After the link, so it's above it and comes second with the keyboard. */}
      <div className="absolute end-2 top-2 lg:end-3 lg:top-3">
        <CourseMenu course={{ id: draft.id, title: draft.subject, loses: syllabus && syllabus !== 'failed' ? 'syllabus' : 'answers' }} />
      </div>
      <svg aria-hidden="true" viewBox="0 0 320 44" preserveAspectRatio="none" className="pointer-events-none mt-3 min-h-8 w-full flex-1 fill-none stroke-route-main rtl:-scale-x-100">
        <path d="M0 30C60 30 80 10 140 10S230 36 320 18" strokeWidth="1.5" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex items-end gap-3 pt-3">
        <p className="flex-1 text-[15px] leading-snug"><bdi>{syllabus ? t(`syllabus.${syllabus}`) : t(answered === total ? 'done' : 'progress', { answered, total })}</bdi></p>
        <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-[15px] font-semibold text-accent-ink">{t('continue')}<ChevronIcon className="rtl:rotate-180" /></span>
      </div>
    </article>
  );
};
