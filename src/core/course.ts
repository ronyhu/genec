export type LessonSummary = {
  id: string;
  title: string;
  description: string;
  status: 'ready' | 'planned'; // planned: in the syllabus, but not written yet
  startedAt: Date | null;
  completedAt: Date | null;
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

const allLessons = (course: Course) => course.modules.flatMap((module) => module.lessons);

export const countLessons = (course: Course) => allLessons(course).length;

export const countReadyLessons = (module: Module) => module.lessons.filter((lesson) => lesson.status === 'ready').length;

export const countCompleted = (lessons: LessonSummary[]) => lessons.filter((lesson) => lesson.completedAt).length;

export const courseProgress = (course: Course) => ({ completed: countCompleted(allLessons(course)), total: countLessons(course) });

// The lesson to open next: the unfinished one opened last, otherwise the first unfinished one.
// Null when every lesson written so far is done.
export const suggestLesson = (course: Course) => {
  const open = allLessons(course).filter((lesson) => lesson.status === 'ready' && !lesson.completedAt);
  const started = open.filter((lesson) => lesson.startedAt).sort((a, b) => Number(b.startedAt) - Number(a.startedAt));
  const lesson = started[0] ?? open[0];
  return lesson ? { lesson, started: lesson === started[0] } : null;
};
