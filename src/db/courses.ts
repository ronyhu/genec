import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { cache } from 'react';
import type { Course } from '@/core/course';
import { readLesson } from '@/core/lessons/lesson';
import { getDatabase } from './client';
import { getCurrentUser } from './current-user';
import { isId } from './is-id';
import { courses, exercises, lessonProgress, lessons, modules, projects, sources } from './schema';

const loadCourses = async (courseId?: string): Promise<Course[]> => {
  const db = getDatabase();
  const user = await getCurrentUser();
  const rows = await db
    .select({ course: { id: courses.id, title: courses.title, language: courses.language }, project: { title: projects.title, brief: projects.brief } })
    .from(courses)
    .leftJoin(projects, eq(projects.courseId, courses.id))
    .where(and(eq(courses.userId, user.id), eq(courses.status, 'active'), courseId ? eq(courses.id, courseId) : undefined))
    .orderBy(desc(courses.createdAt), asc(courses.id));
  if (rows.length === 0) return [];

  const moduleRows = await db.select().from(modules).where(inArray(modules.courseId, rows.map((row) => row.course.id))).orderBy(asc(modules.position));
  // Everything except the content, which is large and only needed on the lesson page.
  const lessonRows = await db
    .select({
      moduleId: lessons.moduleId,
      summary: {
        id: lessons.id,
        title: lessons.title,
        description: lessons.description,
        status: lessons.status,
        startedAt: lessonProgress.startedAt,
        completedAt: lessonProgress.completedAt,
      },
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .leftJoin(lessonProgress, and(eq(lessonProgress.lessonId, lessons.id), eq(lessonProgress.userId, user.id)))
    .where(inArray(modules.courseId, rows.map((row) => row.course.id)))
    .orderBy(asc(lessons.position));

  return rows.map(({ course, project }) => ({
    id: course.id,
    title: course.title,
    language: course.language,
    project,
    modules: moduleRows.filter((module) => module.courseId === course.id).map((module) => ({
      title: module.title,
      reason: module.reason,
      lessons: lessonRows.filter((lesson) => lesson.moduleId === module.id).map((lesson) => lesson.summary),
    })),
  }));
};

export const getCourses = () => loadCourses();

export const getCourse = cache(async (courseId: string) => (isId(courseId) ? (await loadCourses(courseId))[0] ?? null : null));

// Permanent: the database deletes everything below the course with it. Unfinished courses have deleteDraft.
export const deleteCourse = async (courseId: string) => {
  if (!isId(courseId)) return;
  const user = await getCurrentUser();
  await getDatabase().delete(courses).where(and(eq(courses.id, courseId), eq(courses.userId, user.id), eq(courses.status, 'active')));
};

// What the learner typed in onboarding. Only the course page shows it, so the cards on Home don't load it.
// Null when there's none, or when the course isn't the user's.
export const getCourseGoal = async (courseId: string) => {
  if (!isId(courseId)) return null;
  const user = await getCurrentUser();
  const [course] = await getDatabase()
    .select({ goal: courses.goal })
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.userId, user.id), eq(courses.status, 'active')));
  return course?.goal ?? null;
};

export const toExercise = ({ id, type, content }: typeof exercises.$inferSelect) => ({ ...content, id, type });

// Call this only for a lesson that belongs to a course from getCourse, which checks whose course it is.
export const getLessonContent = cache(async (lessonId: string) => {
  const db = getDatabase();
  const [lesson] = await db.select({ blocks: lessons.content }).from(lessons).where(eq(lessons.id, lessonId));
  if (!lesson?.blocks) return null;
  const [exerciseRows, sourceRows] = await Promise.all([
    db.select().from(exercises).where(eq(exercises.lessonId, lessonId)).orderBy(asc(exercises.position)),
    db.select().from(sources).where(eq(sources.lessonId, lessonId)).orderBy(asc(sources.position)),
  ]);
  return readLesson({
    blocks: lesson.blocks,
    exercises: exerciseRows.map(toExercise),
    sources: sourceRows,
  });
});
