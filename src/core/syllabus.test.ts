import { describe, expect, test } from 'vitest';
import { applyEdit, chosenModules, countChosen, findChanges, nextReset, typedTitles, type Syllabus, type SyllabusEdit } from './syllabus';

const lesson = (id: string) => ({ id, title: id, description: '', depth: 'normal' as const, typed: false });
const syllabus: Syllabus = {
  title: 'T',
  modules: [
    { id: 'M1', title: 'one', reason: 'r', lessons: [lesson('a'), lesson('b')] },
    { id: 'M2', title: 'two', reason: 'r', lessons: [lesson('c')] },
  ],
  project: { title: 'P', brief: 'b' },
};
const order = (value: Syllabus | null) => value?.modules.map((module) => `${module.id}:${module.lessons.map(({ id }) => id).join('')}`).join(' ');
const edit = (...edits: SyllabusEdit[]) => edits.reduce<Syllabus | null>((current, next) => current && applyEdit(current, next), syllabus);

describe('editing a syllabus', () => {
  test('moves lessons inside a module, into the next one, and whole modules', () => {
    expect(order(edit({ type: 'move', id: 'a', by: 1 }))).toBe('M1:ba M2:c');
    expect(order(edit({ type: 'move', id: 'b', by: 1 }))).toBe('M1:a M2:bc');
    expect(order(edit({ type: 'move', id: 'c', by: -1 }))).toBe('M1:abc M2:');
    expect(order(edit({ type: 'move', id: 'M2', by: -1 }))).toBe('M2:c M1:ab');
    expect(edit({ type: 'move', id: 'a', by: -1 })).toBeNull();
    expect(edit({ type: 'move', id: 'M2', by: 1 })).toBeNull();
  });

  test('removes and adds, but never leaves a syllabus without lessons', () => {
    expect(order(edit({ type: 'remove', id: 'a' }))).toBe('M1:b M2:c');
    expect(order(edit({ type: 'remove', id: 'M1' }))).toBe('M2:c');
    expect(edit({ type: 'remove', id: 'M1' }, { type: 'remove', id: 'M2' })).toBeNull();
    expect(edit({ type: 'remove', id: 'M1' }, { type: 'remove', id: 'c' })).toBeNull();
    expect(edit({ type: 'remove', id: 'gone' })).toBeNull();
    const added = edit({ type: 'add', moduleId: 'M2', id: 'n', title: 'New' });
    expect(order(added)).toBe('M1:ab M2:cn');
    expect(typedTitles(added!)).toEqual(['New']);
    expect(edit({ type: 'add', moduleId: 'M2', id: 'a', title: 'Same id' })).toBeNull();
  });

  test('leaves known lessons and empty modules out of the course', () => {
    const changed = edit({ type: 'depth', id: 'c', depth: 'known' }, { type: 'depth', id: 'a', depth: 'deeper' })!;
    expect(chosenModules(changed).map((module) => module.id)).toEqual(['M1']);
    expect(countChosen(changed)).toBe(2);
    expect(order(changed)).toBe('M1:ab M2:c'); // still in the syllabus, so it can be turned back on
  });

  test('finds what was added or rewritten, not what only moved', () => {
    const moved = edit({ type: 'move', id: 'b', by: 1 })!;
    expect(findChanges(syllabus, moved)).toEqual([]);
    const rewritten = { ...moved, modules: [{ ...moved.modules[0], reason: 'new' }, { ...moved.modules[1], lessons: [...moved.modules[1].lessons, lesson('x')] }] };
    expect(findChanges(syllabus, rewritten)).toEqual(['M1', 'x']);
  });
});

test('the daily limit starts again at midnight in California', () => {
  expect(nextReset(new Date('2026-12-17T09:30:00Z')).toISOString()).toBe('2026-12-18T08:00:00.000Z'); // winter: 10:00 in Israel
  expect(nextReset(new Date('2026-12-17T07:59:59Z')).toISOString()).toBe('2026-12-17T08:00:00.000Z');
  expect(nextReset(new Date('2026-07-01T12:00:00Z')).toISOString()).toBe('2026-07-02T07:00:00.000Z');
});
