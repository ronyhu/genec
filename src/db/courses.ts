import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { cache } from 'react';
import { z } from 'zod';
import type { Course } from '@/core/course';
import { readLesson } from '@/core/lessons/lesson';
import { getDatabase } from './client';
import { getCurrentUser } from './current-user';
import { courses, exercises, lessons, modules, projects, sources } from './schema';

// PostgreSQL rejects an id that isn't a UUID with an error. For us it's simply a course that doesn't exist.
const isId = (id: string) => z.guid().safeParse(id).success;

const loadCourses = async (courseId?: string): Promise<Course[]> => {
  const db = getDatabase();
  const user = await getCurrentUser();
  const rows = await db
    .select({ course: courses, project: { title: projects.title, brief: projects.brief } })
    .from(courses)
    .leftJoin(projects, eq(projects.courseId, courses.id))
    .where(and(eq(courses.userId, user.id), courseId ? eq(courses.id, courseId) : undefined))
    .orderBy(desc(courses.createdAt), asc(courses.id));
  if (rows.length === 0) return [];

  const moduleRows = await db.select().from(modules).where(inArray(modules.courseId, rows.map((row) => row.course.id))).orderBy(asc(modules.position));
  // Everything except the content, which is large and only needed on the lesson page.
  const lessonRows = await db
    .select({ id: lessons.id, moduleId: lessons.moduleId, title: lessons.title, description: lessons.description, status: lessons.status })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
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
      lessons: lessonRows
        .filter((lesson) => lesson.moduleId === module.id)
        .map(({ id, title, description, status }) => ({ id, title, description, status })),
    })),
  }));
};

export const getCourses = () => loadCourses();

export const getCourse = cache(async (courseId: string) => (isId(courseId) ? (await loadCourses(courseId))[0] ?? null : null));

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
    exercises: exerciseRows.map(({ id, type, content }) => ({ ...content, id, type })),
    sources: sourceRows,
  });
});
