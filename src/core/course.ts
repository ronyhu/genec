export type LessonSummary = {
  id: string;
  title: string;
  description: string;
  status: 'ready' | 'planned'; // planned: in the syllabus, but not written yet
};
export type Module = { title: string; lessons: LessonSummary[] };
export type Course = { id: string; title: string; language: string; modules: Module[] };

// Finds a lesson, its place in its module, and the lesson after it, which may be in the next module.
export const locateLesson = (course: Course, lessonId: string) => {
  const all = course.modules.flatMap((module) => module.lessons.map((lesson, index) => ({ module, lesson, number: index + 1 })));
  const index = all.findIndex(({ lesson }) => lesson.id === lessonId);
  if (index === -1) return null;
  return { ...all[index], next: all[index + 1]?.lesson ?? null };
};
