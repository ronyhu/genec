'use client';

// A Client Component, because it follows the current lesson and opens and closes on small screens.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { courseProgress, type Course } from '@/core/course';
import { direction } from '@/i18n/locales';
import { CheckIcon, ChevronIcon } from '../icons';
import { ProgressBar } from '../progress-bar';

export const CourseOutline = ({ course }: { course: Course }) => {
  const t = useTranslations('lesson');
  const tNav = useTranslations('nav');
  const tCourse = useTranslations('course');
  const progress = courseProgress(course);
  const { lessonId } = useParams<{ lessonId: string }>();
  const [openOn, setOpenOn] = useState<string | null>(null); // remembers the lesson, so moving to another one closes it
  const open = openOn === lessonId;
  return (
    <>
      <div className="flex flex-1 justify-end lg:hidden">
        <button
          aria-expanded={open}
          aria-controls="course-outline"
          onClick={() => setOpenOn(open ? null : lessonId)}
          className="flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-[15px] hover:bg-selected aria-expanded:bg-selected"
        >
          {t('outline')}
          <ChevronIcon className={open ? '-rotate-90' : 'rotate-90'} />
        </button>
      </div>
      <nav
        id="course-outline"
        aria-label={t('outline')}
        lang={course.language}
        dir={direction(course.language)}
        className={`${open ? 'flex' : 'hidden'} absolute inset-x-2 top-full max-h-[70dvh] flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-panel p-3 shadow-popover lg:static lg:flex lg:max-h-none lg:min-h-0 lg:flex-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
      >
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-[10px] px-3 text-sm text-muted hover:bg-selected hover:text-ink lg:min-h-8">
          <ChevronIcon className="ltr:rotate-180" />
          {tNav('courses')}
        </Link>
        <Link href={`/courses/${course.id}`} className="px-3 font-heading text-[17px] leading-snug font-semibold text-balance hover:underline">{course.title}</Link>
        <div className="flex flex-col gap-1.5 px-3 pb-1">
          <ProgressBar {...progress} />
          <p className="text-sm text-muted"><bdi>{tCourse('progress', progress)}</bdi></p>
        </div>
        <div className="flex flex-col gap-1">
          {course.modules.map((module, index) => (
            <details key={index} open={module.lessons.some((lesson) => lesson.id === lessonId)} className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[10px] px-3 py-2 text-[15px] leading-snug font-semibold hover:bg-selected lg:min-h-10 [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{module.title}</span>
                <ChevronIcon className="text-muted group-open:rotate-90 group-not-open:rtl:rotate-180" />
              </summary>
              <ol className="my-1 ms-4 border-s-[1.5px] border-route ps-1.5">
                {module.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    {lesson.status === 'ready' ? (
                      <Link
                        href={`/courses/${course.id}/lessons/${lesson.id}`}
                        aria-current={lesson.id === lessonId ? 'page' : undefined}
                        className="relative flex min-h-11 items-center gap-2 rounded-[10px] px-3 py-1.5 text-[15px] leading-snug hover:bg-selected aria-[current=page]:bg-selected aria-[current=page]:font-semibold aria-[current=page]:shadow-sm lg:min-h-9"
                      >
                        {lesson.id === lessonId && <span className="absolute -start-[13px] size-3 rounded-full border-[2.5px] border-accent bg-panel" />}
                        <span className="flex-1">{lesson.title}</span>
                        {lesson.completedAt && <><CheckIcon /><span className="sr-only"> ({t('completed')})</span></>}
                      </Link>
                    ) : (
                      <span className="flex min-h-11 items-center px-3 py-1.5 text-[15px] leading-snug text-muted lg:min-h-9">
                        <span>{lesson.title}<span className="sr-only"> ({t('planned')})</span></span>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      </nav>
    </>
  );
};
