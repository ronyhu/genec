import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { countReadyLessons, type LessonSummary, type Module } from '@/core/course';
import { ChevronIcon } from '../icons';
import { PathStep } from './path-step';

// <details> is the browser's own collapsible section, so this needs no JavaScript of ours.
export const CourseModule = async ({ courseId, module, number, open, last }: { courseId: string; module: Module; number: number; open: boolean; last: boolean }) => {
  const t = await getTranslations('course');
  const ready = countReadyLessons(module);
  return (
    <PathStep active={ready > 0} last={last}>
      <details open={open} className="group rounded-[14px] border border-line bg-panel shadow-raised">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 rounded-[14px] px-4 py-3 hover:bg-soft/50 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-0.5 lg:flex-row lg:items-center">
            <h2 className="min-w-0 flex-1 font-heading text-lg leading-snug font-semibold">{number}. {module.title}</h2>
            <span className="shrink-0 text-sm text-muted"><bdi>{t('readyCount', { ready, total: module.lessons.length })}</bdi></span>
          </span>
          <ChevronIcon className="text-muted group-open:rotate-90 group-not-open:rtl:rotate-180" />
        </summary>
        <div className="grid gap-x-10 gap-y-4 border-t border-line p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
          <p className="max-w-prose text-[15px] leading-relaxed text-pretty text-muted">{module.reason}</p>
          <ol className="flex flex-col divide-y divide-line">
            {module.lessons.map((lesson, index) => <LessonRow key={lesson.id} courseId={courseId} lesson={lesson} number={index + 1} />)}
          </ol>
        </div>
      </details>
    </PathStep>
  );
};

const LessonRow = async ({ courseId, lesson, number }: { courseId: string; lesson: LessonSummary; number: number }) => {
  const t = await getTranslations('lesson');
  const ready = lesson.status === 'ready';
  return (
    <li className={`relative flex items-center gap-4 py-3 first:pt-0 last:pb-0 ${ready ? 'group/lesson' : 'text-muted'}`}>
      <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center self-start rounded-full text-sm font-semibold ${ready ? 'bg-accent text-on-accent' : 'bg-soft'}`}>{number}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="text-base leading-snug font-semibold">
          {ready
            ? <Link href={`/courses/${courseId}/lessons/${lesson.id}`} className="after:absolute after:inset-0 group-hover/lesson:underline">{lesson.title}</Link>
            : lesson.title}
        </h3>
        <p className="text-[15px] leading-normal text-pretty text-muted">{lesson.description}</p>
        {!ready && <p className="text-sm sm:hidden"><bdi>{t('planned')}</bdi></p>}
      </div>
      {ready ? <ChevronIcon className="text-accent-ink rtl:rotate-180" /> : <span className="hidden shrink-0 text-sm sm:block"><bdi>{t('planned')}</bdi></span>}
    </li>
  );
};
