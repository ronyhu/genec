import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CourseModule } from '@/components/course/course-module';
import { CourseProject } from '@/components/course/course-project';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { countLessons, countReadyLessons, firstReadyLesson } from '@/core/course';
import { getCourse } from '@/db/courses';

type Props = PageProps<'/courses/[courseId]'>;

const loadCourse = async (params: Props['params']) => (await getCourse((await params).courseId)) ?? notFound();

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await loadCourse(params)).title });

const CoursePage = async ({ params }: Props) => {
  const course = await loadCourse(params);
  const t = await getTranslations();
  const lesson = firstReadyLesson(course);
  // The module you can read in starts open. If nothing is written yet, the first one does.
  const openModule = Math.max(0, course.modules.findIndex((module) => countReadyLessons(module) > 0));
  return (
    <Panel lang={course.language}>
      <PageHeader
        title={course.title}
        description={<bdi>{t('home.modules', { count: course.modules.length })} <span aria-hidden="true">·</span> {t('home.lessons', { count: countLessons(course) })}</bdi>}
      >
        {lesson && (
          <Link href={`/courses/${course.id}/lessons/${lesson.id}`} className="mt-2 mb-4 flex min-h-11 items-center self-start rounded-[10px] bg-accent px-5.5 py-2 text-[15px] leading-snug font-bold text-on-accent lg:mb-0">
            <bdi>{t.rich('course.read', { title: () => <bdi>{lesson.title}</bdi> })}</bdi>
          </Link>
        )}
      </PageHeader>
      <ol className="flex flex-col px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {course.modules.map((module, index) => (
          <CourseModule key={index} courseId={course.id} module={module} number={index + 1} open={index === openModule} last={!course.project && index === course.modules.length - 1} />
        ))}
        {course.project && <CourseProject project={course.project} />}
      </ol>
    </Panel>
  );
};

export default CoursePage;
