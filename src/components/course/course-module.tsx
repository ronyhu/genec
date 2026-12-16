import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { countCompleted, countReadyLessons, type LessonSummary, type Module } from '@/core/course';
import { CheckIcon, ChevronIcon } from '../icons';
import { PathStep } from './path-step';

// <details> is the browser's own collapsible section, so this needs no JavaScript of ours.
export const CourseModule = async ({ courseId, module, number, open, nextLessonId, last }: {
  courseId: string;
  module: Module;
  number: number;
  open: boolean;
  nextLessonId?: string; // the lesson to highlight, in this module or another
  last: boolean;
}) => {
  const t = await getTranslations('course');
  const total = module.lessons.length;
  const ready = countReadyLessons(module);
  const completed = countCompleted(module.lessons);
  const state = completed === total ? 'done' : module.lessons.some((lesson) => lesson.id === nextLessonId) ? 'current' : 'ahead';
  return (
    <PathStep state={state} last={last}>
      <details open={open} className="group rounded-[14px] border border-line bg-panel shadow-raised">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 rounded-[14px] px-4 py-3 hover:bg-soft/50 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-0.5 lg:flex-row lg:items-center">
            <h2 className="min-w-0 flex-1 font-heading text-lg leading-snug font-semibold">{number}. {module.title}</h2>
            <span className="shrink-0 text-sm text-muted"><bdi>{completed > 0 ? t('progress', { completed, total }) : t('readyCount', { ready, total })}</bdi></span>
          </span>
          <ChevronIcon className="text-muted group-open:rotate-90 group-not-open:rtl:rotate-180" />
        </summary>
        <div className="grid gap-x-10 gap-y-4 border-t border-line p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
          <p className="max-w-prose text-[15px] leading-relaxed text-pretty text-muted">{module.reason}</p>
          <ol className="flex flex-col divide-y divide-line">
            {module.lessons.map((lesson, index) => <LessonRow key={lesson.id} courseId={courseId} lesson={lesson} number={index + 1} isNext={lesson.id === nextLessonId} />)}
          </ol>
        </div>
      </details>
    </PathStep>
  );
};

const LessonRow = async ({ courseId, lesson, number, isNext }: { courseId: string; lesson: LessonSummary; number: number; isNext: boolean }) => {
  const t = await getTranslations('lesson');
  const ready = lesson.status === 'ready';
  const note = !ready ? t('planned') : lesson.completedAt ? t('completed') : null;
  return (
    <li className={`relative flex items-center gap-4 py-3 first:pt-0 last:pb-0 ${ready ? 'group/lesson' : 'text-muted'}`}>
      <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center self-start rounded-full text-sm font-semibold ${isNext ? 'bg-accent text-on-accent' : ready ? 'bg-soft-strong' : 'bg-soft'}`}>
        {lesson.completedAt ? <CheckIcon /> : number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h3 className="text-base leading-snug font-semibold">
          {ready
            ? <Link href={`/courses/${courseId}/lessons/${lesson.id}`} className="after:absolute after:inset-0 group-hover/lesson:underline">{lesson.title}</Link>
            : lesson.title}
        </h3>
        <p className="text-[15px] leading-normal text-pretty text-muted">{lesson.description}</p>
        {note && <p className="text-sm text-muted sm:hidden"><bdi>{note}</bdi></p>}
      </div>
      {note && <span className="hidden shrink-0 text-sm text-muted sm:block"><bdi>{note}</bdi></span>}
      {ready && <ChevronIcon className="text-accent-ink rtl:rotate-180" />}
    </li>
  );
};
