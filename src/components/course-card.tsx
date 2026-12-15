import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { countLessons, firstReadyLesson, type Course } from '@/core/course';
import { direction } from '@/i18n/locales';
import { ChevronIcon } from './icons';
import { smoothPath, type Point } from './smooth-path';

// The whole card is clickable: the title link stretches over it, so screen readers hear one link and not three.
export const CourseCard = async ({ course }: { course: Course }) => {
  const t = await getTranslations('home');
  const lesson = firstReadyLesson(course);
  return (
    <article
      lang={course.language}
      dir={direction(course.language)}
      className="group relative flex flex-col overflow-hidden rounded-[14px] border border-line bg-panel shadow-raised transition hover:border-line-strong has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-ink motion-safe:hover:-translate-y-0.5"
    >
      <CourseRoutes seed={course.id} />
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        <h2 className="font-heading text-lg leading-snug font-semibold text-balance">
          {lesson
            ? <Link href={`/courses/${course.id}/lessons/${lesson.id}`} className="outline-none after:absolute after:inset-0">{course.title}</Link>
            : course.title}
        </h2>
        <p className="text-sm text-muted">
          <bdi>{t('modules', { count: course.modules.length })} <span aria-hidden="true">·</span> {t('lessons', { count: countLessons(course) })}</bdi>
        </p>
        {lesson && (
          <div className="mt-auto flex items-end gap-3 pt-5">
            <p className="flex min-w-0 flex-1 flex-col text-[15px] leading-snug">
              <span className="text-sm text-muted">{t('readyLesson')}</span>
              {lesson.title}
            </p>
            <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-[15px] font-semibold text-accent-ink">
              {t('openLesson')}
              <ChevronIcon className="rtl:rotate-180" />
            </span>
          </div>
        )}
      </div>
    </article>
  );
};

const LINES = 7;
const MAIN = 3;

// Every course gets its own landscape, always the same one, drawn from its id.
const CourseRoutes = ({ seed }: { seed: string }) => {
  const phase = [...seed].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) % 628, 7) / 100;
  const lines = Array.from({ length: LINES }, (_, line) =>
    Array.from({ length: 11 }, (_, step): Point => {
      const x = step / 10;
      const bend = 15 * Math.sin(x * 5 + phase) + 7 * Math.sin(x * 8 + phase * 2 + line * 0.3);
      return [x * 320, 24 + line * 8 + bend];
    }));
  const start = lines[MAIN][1];
  return (
    <div aria-hidden="true" className="relative h-24 shrink-0 border-b border-line bg-soft/50 rtl:-scale-x-100">
      <svg viewBox="0 0 320 96" preserveAspectRatio="none" className="size-full fill-none [&_path]:[vector-effect:non-scaling-stroke]">
        {lines.map((points, line) => (
          <path key={line} d={smoothPath(points)} className={line === MAIN ? 'stroke-route-main' : 'stroke-route'} strokeWidth={line === MAIN ? 1.5 : 1} />
        ))}
        <path d={smoothPath(lines[MAIN], 1)} className="stroke-accent" strokeWidth="2.5" />
      </svg>
      <span
        className="absolute size-3 -translate-1/2 rounded-full border-[2.5px] border-accent bg-panel"
        style={{ left: `${start[0] / 3.2}%`, top: `${start[1] / 0.96}%` }}
      />
    </div>
  );
};
