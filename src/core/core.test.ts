import { describe, expect, test } from 'vitest';
import { samples } from '../db/samples';
import { countReadyLessons, courseProgress, locateLesson, suggestLesson, type LessonSummary } from './course';
import { readBlocks } from './lessons/blocks';
import { checkAnswer, exerciseSchema } from './lessons/exercises';
import { paragraphs, parseInline } from './lessons/inline';
import { readLesson } from './lessons/lesson';

describe('blocks', () => {
  test('one block we cannot read does not affect the others', () => {
    const good = { type: 'text', text: 'Hello' };
    expect(readBlocks([good, { type: 'from-the-future', data: 1 }, { type: 'steps', steps: [] }, null])).toEqual([
      good, { type: 'unsupported' }, { type: 'unsupported' }, { type: 'unsupported' },
    ]);
  });
});

test('an exercise needs a correct option that exists', () => {
  const exercise = { type: 'choice', id: '1', question: '?', options: ['a', 'b'], correctOption: 1, explanation: '!' };
  expect(exerciseSchema.safeParse(exercise).success).toBe(true);
  expect(exerciseSchema.safeParse({ ...exercise, correctOption: 2 }).success).toBe(false);
});

describe('inline text', () => {
  test('finds code and bold', () => {
    expect(parseInline('Use `a ** b`, **not** 2 * 3')).toEqual([
      { type: 'text', text: 'Use ' }, { type: 'code', text: 'a ** b' }, { type: 'text', text: ', ' },
      { type: 'bold', text: 'not' }, { type: 'text', text: ' 2 * 3' },
    ]);
  });
  test('leaves unfinished marks alone', () => {
    expect(parseInline('a ` b ** c')).toEqual([{ type: 'text', text: 'a ` b ** c' }]);
  });
  test('splits paragraphs at blank lines', () => {
    expect(paragraphs('one\ntwo\n\nthree\n')).toEqual(['one\ntwo', 'three\n']);
  });
});

test('an answer is checked against its exercise', () => {
  const exercise = exerciseSchema.parse({ type: 'choice', id: '1', question: '?', options: ['a', 'b'], correctOption: 1, explanation: '!' });
  expect(checkAnswer(exercise, 1)).toEqual({ correct: true });
  expect(checkAnswer(exercise, 0)).toEqual({ correct: false });
  for (const invalid of [2, -1, 0.5, '1', 'length', null, undefined]) expect(checkAnswer(exercise, invalid)).toBeNull();
});

describe('a course', () => {
  const lesson = (id: string, change: Partial<LessonSummary> = {}): LessonSummary =>
    ({ id, title: id, description: '', status: 'ready', startedAt: null, completedAt: null, ...change });
  const course = (...lessons: LessonSummary[]) => ({
    id: 'c', title: '', language: 'en', project: null,
    modules: [{ title: 'A', reason: '', lessons: lessons.slice(0, 2) }, { title: 'B', reason: '', lessons: lessons.slice(2) }],
  });
  const [monday, tuesday] = [new Date('2026-12-14'), new Date('2026-12-15')];

  test('finds a lesson and the one after it, also across modules', () => {
    const c = course(lesson('1'), lesson('2'), lesson('3'));
    expect(locateLesson(c, '2')).toMatchObject({ number: 2, module: { title: 'A' }, next: { id: '3' } });
    expect(locateLesson(c, '3')?.next).toBeNull();
    expect(locateLesson(c, 'x')).toBeNull();
  });

  test('counts lessons', () => {
    const c = course(lesson('1', { completedAt: monday }), lesson('2', { status: 'planned' }), lesson('3'));
    expect(courseProgress(c)).toEqual({ completed: 1, total: 3 });
    expect(countReadyLessons(c.modules[0])).toBe(1);
  });

  test('suggests the unfinished lesson opened last', () => {
    const c = course(lesson('1', { startedAt: monday }), lesson('2', { startedAt: tuesday, completedAt: tuesday }), lesson('3', { startedAt: tuesday }), lesson('4'));
    expect(suggestLesson(c)).toMatchObject({ lesson: { id: '3' }, started: true });
  });

  test('otherwise suggests the first unfinished lesson, or nothing', () => {
    const done = lesson('1', { startedAt: monday, completedAt: monday });
    const planned = lesson('3', { status: 'planned' });
    expect(suggestLesson(course(done, lesson('2'), planned))).toMatchObject({ lesson: { id: '2' }, started: false });
    expect(suggestLesson(course(done, planned))).toBeNull();
  });
});

test.each(samples)('every ready lesson in the $course.id sample is complete', ({ course, lessons }) => {
  const ready = course.modules.flatMap((module) => module.lessons).filter((lesson) => lesson.status === 'ready');
  expect(ready.length).toBeGreaterThan(0);
  for (const { id } of ready) {
    const lesson = readLesson(lessons[id]);
    expect(lesson.blocks.some((block) => block.type === 'unsupported')).toBe(false);
    expect(lesson.exercises.length).toBeGreaterThan(0);
  }
});
