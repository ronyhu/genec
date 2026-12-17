// The syllabus while it's being shaped. Once approved, it becomes the course's modules and lessons.
import { z } from 'zod';

export const DEPTHS = ['normal', 'known', 'deeper'] as const; // known: the learner already knows it, so it's left out of the course

const lessonSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  depth: z.enum(DEPTHS),
  typed: z.boolean().default(false), // written by the learner, not by AI
});
export const syllabusSchema = z.object({
  title: z.string(),
  modules: z.array(z.object({ id: z.string(), title: z.string(), reason: z.string(), lessons: z.array(lessonSchema) })),
  project: z.object({ title: z.string(), brief: z.string() }),
});
export type Syllabus = z.infer<typeof syllabusSchema>;
export type SyllabusModule = Syllabus['modules'][number];
export type SyllabusLesson = SyllabusModule['lessons'][number];

export const MAX_LESSON_TITLE = 100;
export const MAX_REQUEST = 300;
export const MAX_LESSONS = 40; // each one costs a request to write

const move = z.object({ type: z.literal('move'), id: z.string(), by: z.union([z.literal(-1), z.literal(1)]) });
const remove = z.object({ type: z.literal('remove'), id: z.string() });
const depth = z.object({ type: z.literal('depth'), id: z.string(), depth: z.enum(DEPTHS) });
// What the browser may ask for directly. Adding a lesson isn't here, because its title must be checked first.
export const editSchema = z.discriminatedUnion('type', [move, remove, depth]);
export type SimpleEdit = z.infer<typeof editSchema>;
export type SyllabusEdit = SimpleEdit | { type: 'add'; moduleId: string; id: string; title: string };

const swap = <Item>(items: Item[], index: number, by: number) => {
  const target = index + by;
  if (target < 0 || target >= items.length) return null;
  const result = [...items];
  [result[index], result[target]] = [result[target], result[index]];
  return result;
};

// The browser uses this to show an edit at once, and the server uses it again to save it.
// Null means the edit isn't possible, for example because the lesson is gone.
export const applyEdit = (syllabus: Syllabus, edit: SyllabusEdit): Syllabus | null => {
  const { modules } = syllabus;
  const withLessons = (index: number, lessons: SyllabusLesson[]) => modules.map((module, at) => (at === index ? { ...module, lessons } : module));

  if (edit.type === 'add') {
    const index = modules.findIndex((module) => module.id === edit.moduleId);
    if (index === -1 || !edit.title || countAll(syllabus) >= MAX_LESSONS || modules.some((module) => module.lessons.some((lesson) => lesson.id === edit.id))) return null;
    return { ...syllabus, modules: withLessons(index, [...modules[index].lessons, { id: edit.id, title: edit.title, description: '', depth: 'normal', typed: true }]) };
  }

  const moduleIndex = modules.findIndex((module) => module.id === edit.id);
  if (moduleIndex !== -1) {
    if (edit.type === 'depth') return null;
    const changed = edit.type === 'move' ? swap(modules, moduleIndex, edit.by) : modules.filter((_, index) => index !== moduleIndex);
    return changed?.length ? { ...syllabus, modules: changed } : null;
  }

  const home = modules.findIndex((module) => module.lessons.some((lesson) => lesson.id === edit.id));
  if (home === -1) return null;
  const { lessons } = modules[home];
  const index = lessons.findIndex((lesson) => lesson.id === edit.id);
  if (edit.type === 'depth') return { ...syllabus, modules: withLessons(home, lessons.map((lesson, at) => (at === index ? { ...lesson, depth: edit.depth } : lesson))) };
  const without = lessons.filter((_, at) => at !== index);
  if (edit.type === 'remove') return countAll(syllabus) > 1 ? { ...syllabus, modules: withLessons(home, without) } : null;
  const moved = swap(lessons, index, edit.by);
  if (moved) return { ...syllabus, modules: withLessons(home, moved) };
  // At the edge of its module, a lesson moves into the next one.
  const target = home + edit.by;
  if (!modules[target]) return null;
  const neighbor = modules[target].lessons;
  return {
    ...syllabus,
    modules: modules.map((module, at) => {
      if (at === home) return { ...module, lessons: without };
      return at === target ? { ...module, lessons: edit.by === 1 ? [lessons[index], ...neighbor] : [...neighbor, lessons[index]] } : module;
    }),
  };
};

export const countAll = (syllabus: Syllabus) => syllabus.modules.reduce((sum, module) => sum + module.lessons.length, 0);

// What the course will contain: without lessons the learner already knows, and without modules left empty.
export const chosenModules = (syllabus: Syllabus) =>
  syllabus.modules
    .map((module) => ({ ...module, lessons: module.lessons.filter((lesson) => lesson.depth !== 'known') }))
    .filter((module) => module.lessons.length > 0);

export const countChosen = (syllabus: Syllabus) => chosenModules(syllabus).reduce((sum, module) => sum + module.lessons.length, 0);

export const typedTitles = (syllabus: Syllabus) =>
  syllabus.modules.flatMap((module) => module.lessons.filter((lesson) => lesson.typed).map((lesson) => lesson.title));

// The modules and lessons that AI added or rewrote, to highlight them.
export const findChanges = (before: Syllabus, after: Syllabus) => {
  const texts = new Map(before.modules.flatMap((module) => [
    [module.id, module.title + module.reason] as const,
    ...module.lessons.map((lesson) => [lesson.id, lesson.title + lesson.description] as const),
  ]));
  return after.modules.flatMap((module) => [
    ...(texts.get(module.id) === module.title + module.reason ? [] : [module.id]),
    ...module.lessons.filter((lesson) => texts.get(lesson.id) !== lesson.title + lesson.description).map((lesson) => lesson.id),
  ]);
};

// Background work for a course, and what can go wrong with it.
export type JobProblem = 'not_allowed' | 'unavailable' | 'daily_limit';
export type JobStage = 'checking' | 'writing' | 'reviewing';

// The free daily limit starts again at midnight in California.
export const nextReset = (after: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(after);
  const [hours, minutes, seconds] = ['hour', 'minute', 'second'].map((type) => Number(parts.find((part) => part.type === type)!.value));
  return new Date(Math.floor(after.getTime() / 1000) * 1000 + (24 * 3600 - hours * 3600 - minutes * 60 - seconds) * 1000);
};
