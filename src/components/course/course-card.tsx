import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { countLessons, courseProgress, suggestLesson, type Course } from '@/core/course';
import { direction } from '@/i18n/locales';
import { ChevronIcon } from '../icons';
import { CourseMenu } from './course-menu';
import { smoothPath, type Point } from '../smooth-path';

// The whole card is clickable: the title link stretches over it, so screen readers hear one link and not three.
export const CourseCard = async ({ course }: { course: Course }) => {
  const t = await getTranslations('home');
  const tCourse = await getTranslations('course');
  const suggestion = suggestLesson(course);
  const progress = courseProgress(course);
  return (
    <article
      lang={course.language}
      dir={direction(course.language)}
      className="group relative flex flex-col overflow-hidden rounded-[14px] border border-line bg-panel shadow-raised transition hover:border-line-strong has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent-ink motion-safe:hover:-translate-y-0.5"
    >
      <CourseRoutes seed={course.id} progress={progress.completed / Math.max(progress.total, 1)} />
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        <div className="flex items-start gap-2">
          <h2 className="min-w-0 flex-1 font-heading text-lg leading-snug font-semibold text-balance">
            <Link href={`/courses/${course.id}`} className="outline-none after:absolute after:inset-0">{course.title}</Link>
          </h2>
          {/* The negative margins keep the larger touch area from making the card taller. */}
          <div className="relative -my-2.5 -me-3 lg:-my-1.5 lg:-me-2"><CourseMenu course={{ id: course.id, title: course.title, loses: 'course' }} /></div>
        </div>
        <p className="text-sm text-muted">
          <bdi>
            {progress.completed > 0
              ? tCourse('progress', progress)
              : <>{t('modules', { count: course.modules.length })} <span aria-hidden="true">·</span> {t('lessons', { count: countLessons(course) })}</>}
          </bdi>
        </p>
        <div className="mt-auto flex items-end gap-3 pt-5">
          <p className="flex min-w-0 flex-1 flex-col text-[15px] leading-snug">
            {suggestion
              ? <><span className="text-sm text-muted">{t(suggestion.started ? 'continueLesson' : 'readyLesson')}</span>{suggestion.lesson.title}</>
              : progress.completed > 0 && <bdi className="text-success">{tCourse(progress.completed === progress.total ? 'finished' : 'caughtUp')}</bdi>}
          </p>
          <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-[15px] font-semibold text-accent-ink">
            {t('openCourse')}
            <ChevronIcon className="rtl:rotate-180" />
          </span>
        </div>
      </div>
    </article>
  );
};

const LINES = 7;
const MAIN = 3;
const STEPS = 10;

// Every course gets its own landscape, always the same one, drawn from its id.
// The coral part shows the share of completed lessons, from a short start at 0 to almost the edge at 1.
const CourseRoutes = ({ seed, progress }: { seed: string; progress: number }) => {
  const phase = [...seed].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) % 628, 7) / 100;
  const draw = (line: number, end = 1) =>
    Array.from({ length: STEPS + 1 }, (_, step): Point => {
      const x = (step / STEPS) * end;
      const bend = 15 * Math.sin(x * 5 + phase) + 7 * Math.sin(x * 8 + phase * 2 + line * 0.3);
      return [x * 320, 24 + line * 8 + bend];
    });
  const done = draw(MAIN, 0.08 + progress * 0.86);
  const [x, y] = done[STEPS];
  return (
    <div aria-hidden="true" className="relative h-24 shrink-0 border-b border-line bg-soft/50 rtl:-scale-x-100">
      <svg viewBox="0 0 320 96" preserveAspectRatio="none" className="size-full fill-none [&_path]:[vector-effect:non-scaling-stroke]">
        {Array.from({ length: LINES }, (_, line) => (
          <path key={line} d={smoothPath(draw(line))} className={line === MAIN ? 'stroke-route-main' : 'stroke-route'} strokeWidth={line === MAIN ? 1.5 : 1} />
        ))}
        <path d={smoothPath(done)} className="stroke-accent" strokeWidth="2.5" />
      </svg>
      <span
        className="absolute size-3 -translate-1/2 rounded-full border-[2.5px] border-accent bg-panel"
        style={{ left: `${x / 3.2}%`, top: `${y / 0.96}%` }}
      />
    </div>
  );
};
