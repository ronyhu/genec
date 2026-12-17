import { describe, expect, test } from 'vitest';
import { samples } from '../db/samples';
import { countReadyLessons, courseProgress, locateLesson, suggestLesson, type LessonSummary } from './course';
import { readBlocks } from './lessons/blocks';
import { checkAnswer, exerciseSchema, shownOrder } from './lessons/exercises';
import { nextQuestion, questionKeys, questionRules, readAnswer, type Draft } from './onboarding';
import { paragraphs, parseInline } from './lessons/inline';
import { readLesson } from './lessons/lesson';
import { addsMixedWord, cleanText, hasMixedLetters, hasMixedWord, sameText } from './text';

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

describe('putting steps in order', () => {
  const exercise = { type: 'order', id: '1', question: '?', steps: ['a', 'b', 'c'], explanation: '!' } as const;

  test('needs 3 to 6 different steps', () => {
    const isValid = (steps: string[]) => exerciseSchema.safeParse({ ...exercise, steps }).success;
    expect(isValid(['a', 'b', 'c'])).toBe(true);
    expect(isValid(['a', 'b', 'c', 'd', 'e', 'f'])).toBe(true);
    for (const steps of [['a', 'b'], ['a', 'b', 'c', 'd', 'e', 'f', 'g'], ['a', 'b', 'a'], ['a', 'b', ' a '], ['a', 'b', ' ']]) expect(isValid(steps)).toBe(false);
  });

  test('is right only when every step is in place', () => {
    const order = exerciseSchema.parse(exercise);
    expect(checkAnswer(order, [0, 1, 2])).toEqual({ correct: true });
    expect(checkAnswer(order, [0, 2, 1])).toEqual({ correct: false });
    for (const invalid of [[], [0, 1], [0, 1, 1], [0, 1, 3], [0, 1, -1], [0, 1, 0.5], [0, 1, '2'], [0, 1, 2, 2], new Array(3), 0, '012', { length: 3 }, null, undefined]) {
      expect(checkAnswer(order, invalid)).toBeNull();
    }
  });

  test('shows the steps scrambled, always in the same way', () => {
    const orders = new Set<string>();
    for (let id = 0; id < 200; id++) {
      for (const steps of [['a', 'b', 'c'], ['a', 'b', 'c', 'd', 'e', 'f']]) {
        const shown = shownOrder({ id: String(id), steps });
        expect(shownOrder({ id: String(id), steps })).toEqual(shown);
        expect([...shown].sort()).toEqual(steps.map((_, step) => step));
        expect(shown).not.toEqual(steps.map((_, step) => step));
        orders.add(shown.join());
      }
    }
    expect(orders.size).toBeGreaterThan(50);
  });
});

describe('choosing everything that is right', () => {
  const exercise = { type: 'multiple', id: '1', question: '?', options: ['a', 'b', 'c', 'd'], correctOptions: [0, 2], explanation: '!' };

  test('needs at least two correct options that exist, and a wrong one', () => {
    const isValid = (change: object) => exerciseSchema.safeParse({ ...exercise, ...change }).success;
    expect(isValid({})).toBe(true);
    for (const correctOptions of [[], [0], [0, 0], [0, 4], [0, -1], [0, 1, 2, 3]]) expect(isValid({ correctOptions })).toBe(false);
    expect(isValid({ options: ['a', 'b'], correctOptions: [0, 1] })).toBe(false);
  });

  test('is right when all of them are chosen and nothing else, in any order', () => {
    const multiple = exerciseSchema.parse(exercise);
    expect(checkAnswer(multiple, [0, 2])).toEqual({ correct: true });
    expect(checkAnswer(multiple, [2, 0])).toEqual({ correct: true });
    for (const wrong of [[0], [0, 1], [0, 1, 2], [0, 1, 2, 3]]) expect(checkAnswer(multiple, wrong)).toEqual({ correct: false });
    for (const invalid of [[], [0, 0], [0, 4], [-1], [0.5], ['0'], new Array(2), 0, 'ab', null, undefined]) expect(checkAnswer(multiple, invalid)).toBeNull();
  });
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

test('finds words that mix Hebrew with another alphabet', () => {
  for (const text of ['שליפת נتונים', 'לפقلות פעם אחת']) expect(hasMixedWord(text)).toBe(true);
  for (const text of ['ניתוח נתונים ב-Python', 'המילה مرحبا בערבית', 'שפת Rust', 'ה-API']) expect(hasMixedWord(text)).toBe(false);
  expect(addsMixedWord('חישוב הπ', 'שיעור: חישוב הπ')).toBe(false); // copied from the learner
  expect(addsMixedWord('חישוב הπ', 'חישוב')).toBe(true);
  expect(hasMixedLetters('סpanis')).toBe(true);
  expect(hasMixedLetters('תכנות ב-Python')).toBe(false);
});

test('removes characters that can disguise a word', () => {
  expect(cleanText('  הע\u200bל\u202Eיב  ')).toBe('העליב');
  expect(cleanText('ｉｎｓｕｌｔ\nme')).toBe('insult me');
  expect(cleanText('\u3164\u034F\uFE0F')).toBe(''); // these look empty, but aren't counted as spaces
});

test('compares texts without capital letters, punctuation and spaces', () => {
  expect(sameText(' Rust. ', 'rust')).toBe(true);
  expect(sameText('אכילה!', 'אכילה')).toBe(true);
  expect(sameText('C', 'C++')).toBe(false);
  expect(sameText('C', 'C#')).toBe(false);
});

describe('onboarding', () => {
  const tailored = (labels: string[]) => ({ question: '?', hint: '', options: labels.map((label) => ({ label, description: '' })) });
  const draft: Draft = { id: 'd', subject: 'S', answers: {}, tailored: { knowledge: tailored(['a', 'b']), focus: tailored([]) } };
  const read = (key: Parameters<typeof questionRules>[0], selected: string[], text = '') => readAnswer(questionRules(key, draft)!, { selected, text });

  test('accepts only answers that fit the question', () => {
    expect(read('goal', [], '')).toEqual({ selected: [], text: '' }); // optional
    expect(read('level', ['deep'])).not.toBeNull();
    for (const selected of [[], ['deep', 'overview'], ['expert']]) expect(read('level', selected)).toBeNull();
    expect(read('level', ['deep'], 'text')).toBeNull();
    expect(read('language', ['ar'])).not.toBeNull();
    for (const code of ['xx', 'he-IL-x', '../he']) expect(read('language', [code])).toBeNull();
    expect(read('time', ['light'], '2027-02-01')).not.toBeNull();
    for (const date of ['2027-02-31', 'soon']) expect(read('time', ['light'], date)).toBeNull();
    expect(read('style', ['practice', 'video'])).not.toBeNull();
    expect(read('style', ['everything'])).not.toBeNull();
    expect(read('style', ['everything', 'video'])).toBeNull();
    expect(read('knowledge', ['a', 'b'])).not.toBeNull();
    expect(read('knowledge', ['a', 'none'])).toBeNull();
    expect(read('knowledge', [], 'x'.repeat(301))).toBeNull();
    expect(read('knowledge', [], '\uFDFA'.repeat(300))).toBeNull(); // one character that becomes 18
    const withCountry = { ...draft, tailored: { country: tailored(['Israel']) } };
    const country = (selected: string[], text: string) => readAnswer(questionRules('country', withCountry)!, { selected, text });
    expect(country(['Israel'], '')).not.toBeNull();
    expect(country([], 'Germany')).not.toBeNull();
    expect(country(['Israel'], 'Germany')).toBeNull();
    expect(read('focus', [], 'anything')).not.toBeNull(); // general question, free text only
  });

  test('asks in order, and asks the country only when needed', () => {
    const answer = { selected: ['x'], text: '' };
    expect(nextQuestion(draft)).toBe('goal');
    expect(nextQuestion({ ...draft, answers: { goal: answer, level: answer } })).toBe('time');
    expect(questionKeys(draft)).not.toContain('country');
    expect(questionKeys({ ...draft, tailored: { ...draft.tailored, country: tailored(['a']) } }).at(-1)).toBe('country');
  });
});
