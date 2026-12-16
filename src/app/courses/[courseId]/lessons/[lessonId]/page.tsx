import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { LessonBlock } from '@/components/lesson/block';
import { LessonExercise } from '@/components/lesson/exercise';
import { LessonContents } from '@/components/lesson/lesson-contents';
import { NextLesson } from '@/components/lesson/next-lesson';
import { Sources } from '@/components/lesson/sources';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { locateLesson } from '@/core/course';
import { getCourse, getLessonContent } from '@/db/courses';

// A dynamic route: this one file serves every lesson. The names in [brackets] arrive in params.
type Props = PageProps<'/courses/[courseId]/lessons/[lessonId]'>;

const loadLesson = async (params: Props['params']) => {
  const { courseId, lessonId } = await params;
  const course = await getCourse(courseId);
  const place = course && locateLesson(course, lessonId);
  const content = place && await getLessonContent(lessonId);
  if (!course || !place || !content) notFound();
  return { course, content, ...place };
};

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  return { title: (await loadLesson(params)).lesson.title };
};

const LessonPage = async ({ params }: Props) => {
  const { course, module, lesson, number, next, content } = await loadLesson(params);
  const t = await getTranslations('lesson');
  return (
    <Panel lang={course.language}>
      <PageHeader
        label={<>{module.title} <span aria-hidden="true">·</span> <bdi>{t('position', { number, total: module.lessons.length })}</bdi></>}
        title={lesson.title}
        description={lesson.description}
      />
      <div className="grid gap-x-14 gap-y-12 px-4 py-8 sm:px-6 lg:px-8 lg:py-10 xl:grid-cols-[minmax(0,44rem)_minmax(15rem,1fr)]">
        <div className="flex min-w-0 max-w-176 flex-col gap-12">
          <article className="flex flex-col gap-9">
            {content.blocks.map((block, index) => <LessonBlock key={index} block={block} id={`part-${index + 1}`} />)}
          </article>
          {content.exercises.length > 0 && (
            <section id="practice" className="flex scroll-mt-6 flex-col gap-5">
              <h2 className="font-heading text-2xl font-semibold">{t('practice')}</h2>
              {content.exercises.map((exercise, index) => <LessonExercise key={exercise.id} exercise={exercise} number={index + 1} />)}
            </section>
          )}
          {content.sources.length > 0 && <Sources sources={content.sources} />}
          {next && <NextLesson courseId={course.id} lesson={next} />}
        </div>
        <LessonContents content={content} />
      </div>
    </Panel>
  );
};

export default LessonPage;
