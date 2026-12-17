import { getTranslations } from 'next-intl/server';
import { CourseCard } from '@/components/course/course-card';
import { DeleteCourse } from '@/components/course/delete-course';
import { DraftCard } from '@/components/course/draft-card';
import { EmptyCourses } from '@/components/empty-courses';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { StartCourse } from '@/components/start-course';
import { KeepRefreshing } from '@/components/syllabus/keep-refreshing';
import { getCourses } from '@/db/courses';
import { getDrafts } from '@/db/drafts';
import { getSyllabusStatuses } from '@/db/syllabuses';
import { startCourse } from '../new/actions';
import { removeCourse } from './actions';

const HomePage = async () => {
  const t = await getTranslations('home');
  const [courses, drafts] = await Promise.all([getCourses(), getDrafts()]);
  const statuses = await getSyllabusStatuses(drafts);

  const isBuilding = [...statuses.values()].some((status) => status.state === 'building');

  // The same wrapper around both versions, so it stays when the last course is deleted.
  return (
    <DeleteCourse remove={removeCourse}>
      {isBuilding && <KeepRefreshing every={2000} />}
      {courses.length + drafts.length === 0 ? (
        <Panel>
          <PageHeader title={t('title')} description={t('description')} />
          <EmptyCourses />
          <div className="p-4 sm:p-6 lg:px-8 lg:pb-7">
            <StartCourse label={t('subject')} start={startCourse} />
          </div>
        </Panel>
      ) : (
        <Panel>
          <PageHeader compact title={t('coursesTitle')} description={t('coursesDescription')} />
          <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {drafts.map((draft) => <DraftCard key={draft.id} draft={draft} syllabus={statuses.get(draft.id)} />)}
              {courses.map((course) => <CourseCard key={course.id} course={course} />)}
            </div>
          </div>
          {/* Stays in view on wide screens while the cards scroll behind it. */}
          <div className="border-t border-line p-4 sm:p-6 lg:sticky lg:bottom-0 lg:z-1 lg:bg-panel/85 lg:px-8 lg:py-4 lg:backdrop-blur-lg">
            <StartCourse compact label={t('anotherSubject')} start={startCourse} />
          </div>
        </Panel>
      )}
    </DeleteCourse>
  );
};

export default HomePage;
