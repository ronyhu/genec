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

export const countLessons = (course: Course) => course.modules.reduce((sum, module) => sum + module.lessons.length, 0);

// Until progress is saved, a course opens at its first written lesson.
export const firstReadyLesson = (course: Course) =>
  course.modules.flatMap((module) => module.lessons).find((lesson) => lesson.status === 'ready') ?? null;
