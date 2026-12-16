import { describe, expect, test } from 'vitest';
import { samples } from '../db/samples';
import { countLessons, countReadyLessons, firstReadyLesson, locateLesson } from './course';
import { readBlocks } from './lessons/blocks';
import { exerciseSchema } from './lessons/exercises';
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

test('finds a lesson and the one after it, also across modules', () => {
  const lesson = (id: string) => ({ id, title: id, description: '', status: 'planned' as const });
  const course = { id: 'c', title: '', language: 'en', modules: [{ title: 'A', reason: '', lessons: [lesson('1'), lesson('2')] }, { title: 'B', reason: '', lessons: [lesson('3')] }], project: { title: '', brief: '' } };
  expect(locateLesson(course, '2')).toMatchObject({ number: 2, module: { title: 'A' }, next: { id: '3' } });
  expect(locateLesson(course, '3')?.next).toBeNull();
  expect(locateLesson(course, 'x')).toBeNull();
  expect(countLessons(course)).toBe(3);
  expect(countReadyLessons(course.modules[0])).toBe(0);
  expect(firstReadyLesson(course)).toBeNull();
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
