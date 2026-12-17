import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CourseModule } from '@/components/course/course-module';
import { CourseProject } from '@/components/course/course-project';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { ProgressBar } from '@/components/progress-bar';
import { countLessons, countReadyLessons, courseProgress, suggestLesson } from '@/core/course';
import { getCourse, getCourseGoal } from '@/db/courses';

type Props = PageProps<'/courses/[courseId]'>;

const loadCourse = async (params: Props['params']) => (await getCourse((await params).courseId)) ?? notFound();

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await loadCourse(params)).title });

const CoursePage = async ({ params }: Props) => {
  const course = await loadCourse(params);
  const goal = await getCourseGoal(course.id);
  const t = await getTranslations();
  const suggestion = suggestLesson(course);
  const progress = courseProgress(course);
  // The module with the next lesson starts open. If there's none, the first one with something to read does.
  const current = course.modules.findIndex((module) => module.lessons.some((lesson) => lesson.id === suggestion?.lesson.id));
  const openModule = Math.max(0, current === -1 ? course.modules.findIndex((module) => countReadyLessons(module) > 0) : current);
  return (
    <Panel lang={course.language}>
      <PageHeader
        title={course.title}
        description={<bdi>{t('home.modules', { count: course.modules.length })} <span aria-hidden="true">·</span> {t('home.lessons', { count: countLessons(course) })}</bdi>}
      >
        <div className="my-1 flex max-w-80 flex-col gap-1.5">
          <ProgressBar {...progress} />
          <p className="text-sm text-muted"><bdi>{t('course.progress', progress)}</bdi></p>
        </div>
        {suggestion ? (
          <Link href={`/courses/${course.id}/lessons/${suggestion.lesson.id}`} className="mb-4 flex min-h-11 items-center self-start rounded-[10px] bg-accent px-5.5 py-2 text-[15px] leading-snug font-bold text-on-accent lg:mb-0">
            <bdi>{t.rich(suggestion.started ? 'course.continue' : 'course.read', { title: () => <bdi>{suggestion.lesson.title}</bdi> })}</bdi>
          </Link>
        ) : progress.completed === 0 ? (
          <p className="mb-4 text-[15px] text-muted lg:mb-0"><bdi>{t('course.notWritten')}</bdi></p>
        ) : (
          <p className="mb-4 text-[15px] font-semibold text-success lg:mb-0"><bdi>{t(progress.completed === progress.total ? 'course.finished' : 'course.caughtUp')}</bdi></p>
        )}
      </PageHeader>
      {goal && (
        // Below the header, so a long goal never pushes the main button down.
        <div className="flex max-w-176 flex-col gap-0.5 px-4 pt-6 sm:px-6 lg:px-8 lg:pt-7">
          <p className="text-sm text-muted"><bdi>{t('course.goal')}</bdi></p>
          {/* Aligned by its own language, but only as wide as its text, so a short one stays next to the label. */}
          <p dir="auto" className="max-w-full self-start text-[15px] leading-relaxed text-pretty wrap-anywhere">{goal}</p>
        </div>
      )}
      <ol className="flex flex-col px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {course.modules.map((module, index) => (
          <CourseModule
            key={index}
            courseId={course.id}
            module={module}
            number={index + 1}
            open={index === openModule}
            nextLessonId={suggestion?.lesson.id}
            last={!course.project && index === course.modules.length - 1}
          />
        ))}
        {course.project && <CourseProject project={course.project} />}
      </ol>
    </Panel>
  );
};

export default CoursePage;
