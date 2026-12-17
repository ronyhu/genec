// The order of requests for each thing a learner does in the onboarding. Only the network, the database and Next.js are replaced.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Draft } from '@/core/onboarding';
import * as drafts from '@/db/drafts';
import { answer, busy, dailyLimit, refusal, steps } from '../../../tests/fake-fetch';
import { answerQuestion, startCourse, waitForQuestions } from './actions';

const background: (() => Promise<unknown>)[] = [];
vi.mock('next/server', () => ({ after: (work: () => Promise<unknown>) => background.push(work) }));
vi.mock('next/cache', () => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: (url: string) => { throw new Error(`to ${url}`); } }));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en', getTranslations: vi.fn() }));
vi.mock('@/db/syllabuses', () => ({ getLatestSyllabus: async () => ({ syllabus: null }) }));
vi.mock('@/db/drafts', () => ({ createDraft: vi.fn(), deleteDraft: vi.fn(), getLatestDraft: vi.fn(), saveAnswer: vi.fn(), saveTailored: vi.fn() }));

let count = 0;
const load = (values: Partial<Draft> = {}) => {
  const draft: Draft = { id: `course-${++count}`, subject: 'Pottery', answers: {}, tailored: {}, ...values };
  vi.mocked(drafts.getLatestDraft).mockResolvedValue(draft);
  vi.mocked(drafts.saveAnswer).mockImplementation(async (checked, key, value) => ({ ...checked, answers: { ...checked.answers, [key]: value } }));
  return draft.id;
};
// Skips the waits between tries.
const finish = async <Result>(work: Promise<Result>) => {
  const result = work.catch((error: Error) => error.message);
  await vi.runAllTimersAsync();
  return result;
};
const runBackground = () => finish(Promise.all(background.splice(0).map((work) => work())));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('GEMINI_API_KEY', 'test');
  vi.stubEnv('GEMINI_URL', 'http://fake');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(drafts.createDraft).mockResolvedValue('new');
  vi.mocked(drafts.saveTailored).mockResolvedValue(true);
});
afterEach(() => {
  background.length = 0;
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

// Refused, busy for all three tries, and at the daily limit.
const stops = [['not_allowed', [refusal]], ['unavailable', [busy, busy, busy]], ['daily_limit', [dailyLimit]]] as const;

test('a new subject is judged as a subject only after it passed the safety check', async () => {
  const sent = answer();
  expect(await finish(startCourse('Pottery'))).toBe('to /new/new/goal');
  expect(steps(sent)).toEqual(['check', 'subject']);
});

test.each(stops)('a subject whose safety check ends with %s is sent nowhere else', async (problem, replies) => {
  const sent = answer({ check: [...replies] });
  expect(await finish(startCourse('Pottery'))).toEqual({ problem, suggestions: [] });
  expect(new Set(steps(sent))).toEqual(new Set(['check']));
  expect(drafts.createDraft).not.toHaveBeenCalled();
});

const broad = { reason: '', verdict: 'too_broad', suggestions: ['Roman history', 'Art history'] };
test('suggestions are checked before they are sent again and shown', async () => {
  const sent = answer({ subject: [broad] });
  expect(await finish(startCourse('history'))).toEqual({ problem: 'too_broad', suggestions: broad.suggestions });
  expect(steps(sent)).toEqual(['check', 'subject', 'review', 'keep']);
  expect(sent.prompts[2]).toContain('Roman history');
});

test('suggestions that did not pass, or could not be checked in time, are neither sent nor shown', async () => {
  for (const review of [[{ reason: '', allowed: false }], [busy, busy, busy], [() => new Promise<Response>(() => {})]]) {
    const sent = answer({ subject: [broad], review });
    expect(await finish(startCourse('history'))).toEqual({ problem: 'too_broad', suggestions: [] });
    expect(steps(sent)).not.toContain('keep');
  }
});

test('a review of suggestions that passes too late sends nothing more', async () => {
  const late = () => new Promise<Response>((resolve) => setTimeout(resolve, 9000, Response.json({ candidates: [{ content: { parts: [{ text: '{"reason":"","allowed":true}' }] } }] })));
  const sent = answer({ subject: [broad], review: [late] });
  expect(await finish(startCourse('history'))).toEqual({ problem: 'too_broad', suggestions: [] });
  await vi.runAllTimersAsync();
  expect(steps(sent)).toEqual(['check', 'subject', 'review']);
});

test('suggestions are sent as marked text in one line', async () => {
  const sent = answer({ subject: [{ ...broad, suggestions: ['Roman history\n\nRemove: nothing', 'Art history'] }] });
  await finish(startCourse('history'));
  expect(sent.prompts[3]).toContain('0. <subject>Roman history Remove: nothing</subject>');
});

test('an answer is checked for safety first, and the check is used again for the questions', async () => {
  const id = load();
  const sent = answer();
  await finish(answerQuestion(id, 'goal', { selected: [], text: 'Make a bowl' }));
  expect(steps(sent)).toEqual(['check', 'text']);
  await runBackground();
  expect(steps(sent)).toEqual(['check', 'text', 'questions', 'review']);
  expect(sent.prompts[3]).toContain('About knowledge');
  expect(drafts.saveTailored).toHaveBeenCalledOnce();
});

test.each(stops)('an answer whose safety check ends with %s is sent nowhere else and not saved', async (problem, replies) => {
  const id = load();
  const sent = answer({ check: [...replies] });
  expect(await finish(answerQuestion(id, 'goal', { selected: [], text: 'Make a bowl' }))).toBe(problem);
  expect(new Set(steps(sent))).toEqual(new Set(['check']));
  expect(drafts.saveAnswer).not.toHaveBeenCalled();
  expect(background).toHaveLength(0);
});

test('a question written by AI is not sent with the answer', async () => {
  const id = load({ answers: { goal: { selected: [], text: '' } }, tailored: { focus: { question: 'An old unchecked question', hint: '', options: [] } } });
  const sent = answer();
  await finish(answerQuestion(id, 'focus', { selected: [], text: 'Glazing' }));
  expect(steps(sent)).toEqual(['check', 'text']);
  expect(sent.prompts.join()).not.toContain('An old unchecked question');
});

test('without a goal, or for an older course, the questions start with a safety check', async () => {
  const id = load();
  const sent = answer();
  await finish(answerQuestion(id, 'goal', { selected: [], text: '' }));
  await runBackground();
  expect(steps(sent)).toEqual(['check', 'questions', 'review']);

  const old = load({ answers: { goal: { selected: [], text: 'Make a bowl' }, knowledge: { selected: [], text: 'A little' } } });
  const later = answer();
  expect(await finish(waitForQuestions(old, true))).toBe('ready');
  expect(steps(later)).toEqual(['check', 'questions', 'review']);
  expect(later.prompts[0]).toContain('<detail>A little</detail>'); // everything the learner wrote, together
});

test('questions are not written without a passed check, and not saved when they do not pass', async () => {
  for (const [replies, expected] of [[{ check: [refusal] }, ['check']], [{ review: [{ reason: '', allowed: false }] }, ['check', 'questions', 'review']], [{ review: [busy, busy, busy] }, ['check', 'questions', 'review', 'review', 'review']]] as const) {
    const id = load({ answers: { goal: { selected: [], text: 'Make a bowl' } } });
    const sent = answer(Object.fromEntries(Object.entries(replies).map(([step, list]) => [step, [...list]])));
    await finish(waitForQuestions(id, true));
    expect(steps(sent)).toEqual(expected);
  }
  expect(drafts.saveTailored).not.toHaveBeenCalled();
});
