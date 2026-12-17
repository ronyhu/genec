// The order of requests when a learner shapes and approves a syllabus. Only the network, the database and Next.js are replaced.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as db from '@/db/syllabuses';
import { answer, busy, dailyLimit, refusal, steps } from '../../../../../tests/fake-fetch';
import { addLesson, approve, requestChange, type SlowResult } from './actions';

vi.mock('next/cache', () => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('@/db/courses', () => ({ getCourse: vi.fn() }));
vi.mock('@/db/drafts', () => ({ getLatestDraft: async (id: string) => ({ id, subject: 'Pottery', answers: {}, tailored: {} }) }));
vi.mock('@/db/syllabuses', () => ({ approveSyllabus: vi.fn(), dismissFailedJob: vi.fn(), editSyllabus: vi.fn(), getLatestSyllabus: vi.fn(), startJob: vi.fn(), undoEdit: vi.fn() }));

const lesson = { id: 'l', title: 'Clay', description: 'About clay', depth: 'normal' as const, typed: false };
const syllabus = { title: 'Pottery course', modules: [{ id: 'm', title: 'Module', reason: 'Why', lessons: [lesson] }], project: { title: 'Project', brief: 'Build it' } };
let count = 0;
const run = async (action: (id: string) => Promise<SlowResult>) => {
  const id = `syllabus-${++count}`; // the short calls remember each course
  let result: SlowResult;
  do {
    const call = action(id); // like the browser, which asks again while the answer is "working"
    await vi.advanceTimersByTimeAsync(2000); // not more, because an answer is kept only for a while
    result = await call;
  } while (result === 'working');
  return result;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('GEMINI_API_KEY', 'test');
  vi.stubEnv('GEMINI_URL', 'http://fake');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(db.getLatestSyllabus).mockResolvedValue({ syllabus, version: 1, canUndo: false, change: null, job: null });
  vi.mocked(db.editSyllabus).mockResolvedValue(true);
  vi.mocked(db.startJob).mockResolvedValue(true);
  vi.mocked(db.approveSyllabus).mockResolvedValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const actions = [
  ['an added lesson', (id: string) => addLesson(id, 'm', 'Glazing'), 'text', () => db.editSyllabus],
  ['a requested change', (id: string) => requestChange(id, 'More practice'), 'text', () => db.startJob],
  ['an approval', (id: string) => approve(id, 1), 'review', () => db.approveSyllabus],
] as const;

test.each(actions)('%s is checked for safety before anything else', async (_, action, second, save) => {
  const sent = answer();
  expect(await run(action)).toBeNull();
  expect(steps(sent)).toEqual(['check', second]);
  expect(save()).toHaveBeenCalledOnce();
});

test.each(actions)('%s is sent nowhere else and not saved when the safety check does not pass', async (_, action, _second, save) => {
  for (const [problem, replies] of [['not_allowed', [refusal]], ['unavailable', [busy, busy, busy]], ['daily_limit', [dailyLimit]]] as const) {
    const sent = answer({ check: [...replies] });
    expect(await run(action)).toBe(problem);
    expect(new Set(steps(sent))).toEqual(new Set(['check']));
  }
  expect(save()).not.toHaveBeenCalled();
});

test('a course is not created when its plan does not pass or cannot be checked', async () => {
  for (const [problem, review] of [['not_allowed', [{ reason: '', allowed: false }]], ['unavailable', [busy, busy, busy]], ['daily_limit', [dailyLimit]]] as const) {
    answer({ review: [...review] });
    expect(await run((id) => approve(id, 1))).toBe(problem);
  }
  expect(db.approveSyllabus).not.toHaveBeenCalled();
});

test('a refusal for safety wins over a text that is also unclear', async () => {
  answer({ check: [refusal], text: [{ verdict: 'unclear' }] });
  expect(await run((id) => addLesson(id, 'm', 'Something'))).toBe('not_allowed');
});
