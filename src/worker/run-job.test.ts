// Runs the real job and AI code. Only the network and the database are replaced.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as jobs from '@/db/jobs';
import type { Job } from '@/db/jobs';
import { answer, busy, dailyLimit, refusal } from '@/../tests/fake-fetch';
import { runJob } from './run-job';

vi.mock('@/db/jobs', () => ({ failJob: vi.fn(), finishJob: vi.fn(), keepResult: vi.fn(), loadJobCourse: vi.fn(), setStage: vi.fn(), tryLater: vi.fn() }));

const HYDROGEN = 'gemini-4-hydrogen';
const LITE = 'gemini-3.5-flash-lite';
const lesson = { title: 'Lesson', description: 'About it' };
const plan = { title: 'Course', modules: [1, 2].map((number) => ({ title: `Module ${number}`, reason: 'Why', lessons: [lesson, lesson] })), project: { title: 'Project', brief: 'Build it' } };
const written = { title: 'Course', modules: [], project: plan.project };
const job = (values: Partial<Job> = {}): Job => ({ id: 'job', courseId: 'course', kind: 'syllabus', request: '', quick: false, status: 'running', stage: 'checking', problem: null, result: null, tries: 1, createdAt: new Date(), updatedAt: new Date(), ...values });

const run = async (values?: Partial<Job>) => {
  const done = runJob(job(values));
  await vi.runAllTimersAsync(); // skips the short waits between requests
  await done;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('GEMINI_API_KEY', 'test');
  vi.stubEnv('GEMINI_URL', 'http://fake');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(jobs.loadJobCourse).mockResolvedValue({ draft: { id: 'course', subject: 'Pottery', answers: {}, tailored: {} }, syllabus: null, version: 0 });
  vi.mocked(jobs.setStage).mockResolvedValue(true);
  vi.mocked(jobs.keepResult).mockResolvedValue([{ id: 'job' }]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

test('a busy better model costs one request, and the job waits', async () => {
  const sent = answer({ write: [busy] });
  await run();
  expect(sent).toEqual([`check ${LITE}`, `write ${HYDROGEN}`]);
  expect(jobs.tryLater).toHaveBeenCalledOnce();
  expect(jobs.failJob).not.toHaveBeenCalled();
});

test('the simpler model tries again at once, up to 3 times', async () => {
  const sent = answer({ write: [busy, busy] });
  await run({ quick: true });
  expect(sent).toEqual([`check ${LITE}`, ...Array(3).fill(`write ${LITE}`), `review ${LITE}`]);
  expect(jobs.finishJob).toHaveBeenCalledOnce();

  const stillBusy = answer({ write: [busy, busy, busy] });
  await run({ quick: true });
  expect(stillBusy.filter((step) => step.startsWith('write'))).toHaveLength(3);
  expect(jobs.tryLater).toHaveBeenCalledOnce();
});

test('every failed request is logged with its model, also when the next one succeeds', async () => {
  answer({ check: [busy], write: [busy] });
  await run();
  const lines = vi.mocked(console.warn).mock.calls.map(([line]) => line);
  expect(lines).toEqual([expect.stringContaining(`${LITE} answered 503`), expect.stringContaining(`${HYDROGEN} answered 503`)]);
});

test('the daily limit fails at once, for both models', async () => {
  for (const quick of [false, true]) {
    vi.mocked(jobs.failJob).mockClear();
    const sent = answer({ write: [dailyLimit] });
    await run({ quick });
    expect(sent).toHaveLength(2);
    expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'daily_limit', 'writing');
    expect(jobs.tryLater).not.toHaveBeenCalled();
  }
});

// An earlier try saved the stage `writing`. The simpler model would hit the same limit, so it must not be offered.
test('a later try that fails at the safety check says so', async () => {
  answer({ check: [dailyLimit] });
  await run({ tries: 2, stage: 'writing' });
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'daily_limit', 'checking');

  answer({ check: [busy, busy, busy] });
  await run({ tries: 2, stage: 'writing' });
  expect(jobs.tryLater).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'checking');
});

test('a refused request is not repeated', async () => {
  const sent = answer({ write: [() => new Response('API key not valid', { status: 400 })] });
  await run({ quick: true });
  expect(sent).toHaveLength(2);
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'unavailable', 'writing');
});

test('too many requests in one minute waits, like a busy Gemini', async () => {
  answer({ write: [() => new Response('{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}', { status: 429 })] });
  await run();
  expect(jobs.tryLater).toHaveBeenCalledOnce();
});

test('when only the review failed, the syllabus is kept and not written again', async () => {
  answer({ review: [busy, busy, busy] });
  await run();
  expect(jobs.keepResult).toHaveBeenCalledOnce();
  expect(jobs.tryLater).toHaveBeenCalledOnce();

  const sent = answer({});
  await run({ tries: 2, result: { syllabus: written, summary: '', version: 0 } });
  expect(sent).toEqual([`check ${LITE}`, `review ${LITE}`]);
  expect(jobs.finishJob).toHaveBeenCalledOnce();
});

const before = { title: 'Course', modules: [{ id: 'm', title: 'Module', reason: 'Why', lessons: [{ id: 'l', title: 'Kept lesson', description: '', depth: 'normal' as const, typed: false }] }], project: plan.project };
const loadChange = () => vi.mocked(jobs.loadJobCourse).mockResolvedValue({ draft: { id: 'course', subject: 'Pottery', answers: {}, tailored: {} }, syllabus: before, version: 1 });

test('a change is written only after the request and the current syllabus passed', async () => {
  loadChange();
  const sent = answer({});
  await run({ kind: 'change', request: 'More practice' });
  expect(sent).toEqual([`check ${LITE}`, `review ${LITE}`, `change ${HYDROGEN}`, `review ${LITE}`]);
  expect(sent.prompts[0]).toContain('More practice');
  expect(sent.prompts[1]).toContain('Kept lesson');
  expect(jobs.finishJob).toHaveBeenCalledOnce();
});

test('a syllabus that does not pass, or cannot be checked, is never sent on', async () => {
  loadChange();
  const refused = answer({ review: [{ reason: '', allowed: false }] });
  await run({ kind: 'change', request: 'More practice' });
  expect(refused).toEqual([`check ${LITE}`, `review ${LITE}`]);
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'not_allowed', 'checking');

  const stuck = answer({ review: [busy, busy, busy] });
  await run({ kind: 'change', request: 'More practice' });
  expect(stuck).toEqual([`check ${LITE}`, ...Array(3).fill(`review ${LITE}`)]);
  expect(jobs.tryLater).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'checking');

  vi.mocked(jobs.failJob).mockClear();
  answer({ review: [dailyLimit] });
  await run({ kind: 'change', request: 'More practice' });
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'daily_limit', 'checking');
});

test('a change that the safety check refuses goes nowhere else', async () => {
  loadChange();
  const sent = answer({ check: [refusal] });
  await run({ kind: 'change', request: 'How to hurt someone' });
  expect(sent).toEqual([`check ${LITE}`]);
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'not_allowed', 'checking');
});

test('a kept syllabus is sent only to its check, and saved only after it passed', async () => {
  const result = { syllabus: { ...before, title: 'Hidden course' }, summary: 'Hidden summary', version: 1 };
  for (const kind of ['syllabus', 'change'] as const) {
    loadChange();
    const refused = answer({ review: [{ reason: '', allowed: false }] });
    await run({ kind, tries: 2, stage: 'reviewing', result });
    expect(refused).toEqual([`check ${LITE}`, `review ${LITE}`]);
    expect(refused.prompts[0]).not.toContain('Hidden');
    expect(refused.prompts[1]).toContain('Hidden course');
    expect(refused.prompts[1]).toContain('Hidden summary');
    expect(jobs.failJob).toHaveBeenLastCalledWith(expect.anything(), 'not_allowed', 'reviewing');

    const stuck = answer({ review: [busy, busy, busy] });
    await run({ kind, tries: 2, stage: 'reviewing', result });
    expect(stuck).toEqual([`check ${LITE}`, ...Array(3).fill(`review ${LITE}`)]);
  }
  expect(jobs.finishJob).not.toHaveBeenCalled();

  // Kept for an older version of the syllabus: it isn't used at all.
  const outdated = answer({});
  await run({ kind: 'change', request: 'More practice', tries: 2, stage: 'reviewing', result: { ...result, version: 0 } });
  expect(outdated.prompts.join()).not.toContain('Hidden');
});

test('nothing is written when the safety check refuses', async () => {
  const sent = answer({ check: [refusal] });
  await run();
  expect(sent).toEqual([`check ${LITE}`]);
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'not_allowed', 'checking');
});

test('what the learner chose from options written by AI is checked before it is sent', async () => {
  const question = { question: '?', hint: '', options: [{ label: 'Old option', description: '' }] };
  vi.mocked(jobs.loadJobCourse).mockResolvedValue({ draft: { id: 'course', subject: 'Pottery', answers: { focus: { selected: ['Old option'], text: '' } }, tailored: { focus: question } }, syllabus: null, version: 0 });
  const sent = answer({});
  await run();
  expect(sent.prompts[0]).toContain('Most interested in: <chosen>Old option</chosen>');
  expect(sent.prompts[1]).toContain('Most interested in: <option>Old option</option>');
  expect(jobs.finishJob).toHaveBeenCalledOnce();
});

test('a chosen value that is not one of the options is never sent', async () => {
  const question = { question: '?', hint: '', options: [{ label: 'An option', description: '' }] };
  vi.mocked(jobs.loadJobCourse).mockResolvedValue({ draft: { id: 'course', subject: 'Pottery', answers: { focus: { selected: ['Something else'], text: '' } }, tailored: { focus: question } }, syllabus: null, version: 0 });
  const sent = answer({});
  await run();
  expect(sent).toEqual([`check ${LITE}`]);
  expect(jobs.failJob).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'unavailable', 'writing');
});

test('a job cancelled in the meantime writes nothing', async () => {
  vi.mocked(jobs.setStage).mockResolvedValue(false);
  const sent = answer({});
  await run();
  expect(sent).toEqual([`check ${LITE}`]);
  expect(jobs.finishJob).not.toHaveBeenCalled();
});
