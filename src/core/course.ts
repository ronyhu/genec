export type LessonSummary = {
  id: string;
  title: string;
  description: string;
  status: 'ready' | 'planned'; // planned: in the syllabus, but not written yet
};
export type Module = {
  title: string;
  reason: string; // why this module is in the course
  lessons: LessonSummary[];
};
export type Project = { title: string; brief: string }; // always optional for the learner
export type Course = {
  id: string;
  title: string;
  language: string;
  modules: Module[];
  project: Project | null;
};

// Finds a lesson, its place in its module, and the lesson after it, which may be in the next module.
export const locateLesson = (course: Course, lessonId: string) => {
  const all = course.modules.flatMap((module) => module.lessons.map((lesson, index) => ({ module, lesson, number: index + 1 })));
  const index = all.findIndex(({ lesson }) => lesson.id === lessonId);
  if (index === -1) return null;
  return { ...all[index], next: all[index + 1]?.lesson ?? null };
};

export const countLessons = (course: Course) => course.modules.reduce((sum, module) => sum + module.lessons.length, 0);

export const countReadyLessons = (module: Module) => module.lessons.filter((lesson) => lesson.status === 'ready').length;

// Until progress is saved, this is the lesson we suggest.
export const firstReadyLesson = (course: Course) =>
  course.modules.flatMap((module) => module.lessons).find((lesson) => lesson.status === 'ready') ?? null;
