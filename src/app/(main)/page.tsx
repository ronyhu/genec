import { getTranslations } from 'next-intl/server';
import { EmptyCourses } from '@/components/empty-courses';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { StartCourse } from '@/components/start-course';

const HomePage = async () => {
  const t = await getTranslations('home');
  return (
    <Panel>
      <PageHeader title={t('title')} description={t('description')} />
      <EmptyCourses />
      <div className="p-4 sm:p-6 lg:px-8 lg:pb-7">
        <StartCourse />
      </div>
    </Panel>
  );
};

export default HomePage;
