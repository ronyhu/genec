// Courses Gemini wrote during the quality tests. They fill the database until the app can create courses.
import type { Database } from '../client';
import { LOCAL_USER_ID } from '../local-user';
import { courses, exercises, lessons, modules, projects, sources, users } from '../schema';
import architecture from './architecture.json';
import { sampleId } from './id';
import pythonEnglish from './python-en.json';
import python from './python.json';
import stocks from './stocks.json';

type SavedLesson = {
  blocks: unknown[];
  exercises: ({ type: string; id: string } & Record<string, unknown>)[];
  sources: { title: string; url: string; language: string; reason: string }[];
};
type Sample = {
  course: {
    id: string; title: string; subject: string; goal?: string; language: string;
    modules: { title: string; reason: string; lessons: { id: string; title: string; description: string; status: 'ready' | 'planned' }[] }[];
    project: { title: string; brief: string };
  };
  lessons: Record<string, SavedLesson | undefined>;
};
export const samples = [python, architecture, stocks, pythonEnglish] as Sample[];

// Adds the samples that are missing. Courses that already exist are left as they are.
export const seedSamples = (db: Database) => db.transaction(async (tx) => {
  await tx.insert(users).values({ id: LOCAL_USER_ID }).onConflictDoNothing();
  const added: string[] = [];
  for (const [index, { course, lessons: saved }] of samples.entries()) {
    const id = (name: string) => sampleId(`${course.id}/${name}`);
    const [created] = await tx.insert(courses).values({
      id: sampleId(course.id),
      userId: LOCAL_USER_ID,
      title: course.title,
      subject: course.subject,
      goal: course.goal,
      language: course.language,
      createdAt: new Date(Date.now() - index * 60_000), // newest first on the home page, in this order
    }).onConflictDoNothing().returning();
    if (!created) continue;
    added.push(course.title);
    await tx.insert(projects).values({ courseId: created.id, ...course.project });
    for (const [m, module] of course.modules.entries()) {
      const moduleId = id(`module-${m + 1}`);
      await tx.insert(modules).values({ id: moduleId, courseId: created.id, position: m + 1, title: module.title, reason: module.reason });
      for (const [l, lesson] of module.lessons.entries()) {
        const lessonId = id(lesson.id);
        const content = saved[lesson.id];
        await tx.insert(lessons).values({ ...lesson, id: lessonId, moduleId, position: l + 1, content: content?.blocks });
        if (!content) continue;
        await tx.insert(exercises).values(content.exercises.map(({ type, id: name, ...rest }, e) => ({ id: id(`exercise-${name}`), lessonId, position: e + 1, type, content: rest })));
        await tx.insert(sources).values(content.sources.map((source, s) => ({ ...source, lessonId, position: s + 1 })));
      }
    }
  }
  return added;
});
