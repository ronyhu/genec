import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { countAnswered, questionKeys, type Draft } from '@/core/onboarding';
import type { SyllabusStatus } from '@/db/syllabuses';
import { ChevronIcon } from '../icons';
import { ProgressBar } from '../progress-bar';
import { STAGES } from '../syllabus/building-steps';
import { CourseMenu } from './course-menu';

// A course that is still being set up. Dashed, like everything that isn't written yet.
export const DraftCard = async ({ draft, syllabus }: { draft: Draft; syllabus?: SyllabusStatus }) => {
  const t = await getTranslations('home.draft');
  const tStage = await getTranslations('syllabus.building');
  const { stage = null, again = false } = syllabus?.state === 'building' ? syllabus : {};
  const describe = (state: SyllabusStatus['state']) => {
    if (state !== 'building') return t(`syllabus.${state}`);
    return stage ? tStage(stage) : t(again ? 'syllabus.again' : 'syllabus.waiting');
  };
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
        <CourseMenu course={{ id: draft.id, title: draft.subject, loses: syllabus && syllabus.state !== 'failed' ? 'syllabus' : 'answers' }} />
      </div>
      {/* The bar takes the place of the line, which keeps the space, so the card doesn't change its size when building starts or ends. */}
      <div className="pointer-events-none mt-3 grid flex-1 *:[grid-area:1/1]">
        <svg aria-hidden="true" viewBox="0 0 320 44" preserveAspectRatio="none" className={`size-full min-h-8 fill-none stroke-route-main rtl:-scale-x-100 ${stage ? 'invisible' : ''}`}>
          <path d="M0 30C60 30 80 10 140 10S230 36 320 18" strokeWidth="1.5" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
        </svg>
        {stage && (
          <div className="flex flex-col gap-1.5 self-end">
            <p className="text-sm text-muted">{t(again ? 'syllabus.stepAgain' : 'syllabus.step', { step: STAGES.indexOf(stage) + 1, total: STAGES.length })}</p>
            <ProgressBar completed={STAGES.indexOf(stage)} total={STAGES.length} working />
          </div>
        )}
      </div>
      <div className="flex items-end gap-3 pt-3">
        {/* Screen readers announce this only when the text changes: the next step, ready or failed. Several courses can be built at once, so it names the course. */}
        <p role={syllabus && 'status'} className="flex-1 text-[15px] leading-snug">{syllabus && <span className="sr-only"><bdi>{draft.subject}</bdi>: </span>}<bdi>{syllabus ? describe(syllabus.state) : t(answered === total ? 'done' : 'progress', { answered, total })}</bdi></p>
        <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-[15px] font-semibold text-accent-ink">{t('continue')}<ChevronIcon className="rtl:rotate-180" /></span>
      </div>
    </article>
  );
};
