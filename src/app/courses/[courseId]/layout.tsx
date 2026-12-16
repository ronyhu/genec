import { notFound } from 'next/navigation';
import { AppFrame } from '@/components/app-frame';
import { CourseOutline } from '@/components/course/course-outline';
import { getCourse } from '@/db/courses';

// The lesson pages' frame. The course page itself lives in (main), because it uses the regular menu.
// Stays in place while you move between lessons, so the outline keeps its scroll position.
const CourseLayout = async ({ params, children }: LayoutProps<'/courses/[courseId]'>) => {
  const course = await getCourse((await params).courseId);
  if (!course) notFound();
  return <AppFrame wide navigation={<CourseOutline course={course} />}>{children}</AppFrame>;
};

export default CourseLayout;
