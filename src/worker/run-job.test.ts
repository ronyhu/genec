// Runs the real job and AI code. Only the network and the database are replaced.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as jobs from '@/db/jobs';
import type { Job } from '@/db/jobs';
import { runJob } from './run-job';

vi.mock('@/db/jobs', () => ({ failJob: vi.fn(), finishJob: vi.fn(), keepResult: vi.fn(), loadJobCourse: vi.fn(), setStage: vi.fn(), tryLater: vi.fn() }));

const HYDROGEN = 'gemini-4-hydrogen';
const LITE = 'gemini-3.5-flash-lite';
const lesson = { title: 'Lesson', description: 'About it' };
const plan = { title: 'Course', modules: [1, 2].map((number) => ({ title: `Module ${number}`, reason: 'Why', lessons: [lesson, lesson] })), project: { title: 'Project', brief: 'Build it' } };
const written = { title: 'Course', modules: [], project: plan.project };
const job = (values: Partial<Job> = {}): Job => ({ id: 'job', courseId: 'course', kind: 'syllabus', request: '', quick: false, status: 'running', stage: 'checking', problem: null, result: null, tries: 1, createdAt: new Date(), updatedAt: new Date(), ...values });

type Step = 'check' | 'write' | 'review';
const ok = (data: unknown) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] });
const busy = () => new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 503 });
const dailyLimit = () => new Response('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', { status: 429 });

// Answers each step with its next prepared reply, and then normally. Returns the requests that were sent.
const answer = (replies: Partial<Record<Step, (() => Response)[]>>) => {
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (url: string, { body }: { body: string }) => {
    const step: Step = body.includes('You guard the entrance') ? 'check' : body.includes('You review course plans') ? 'review' : 'write';
    sent.push(`${step} ${url.match(/models\/(.*):/)![1]}`);
    return replies[step]?.shift()?.() ?? ok({ check: { teaches: '', category: 'allowed' }, write: plan, review: { reason: '', allowed: true } }[step]);
  });
  return sent;
};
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

test('a job cancelled in the meantime writes nothing', async () => {
  vi.mocked(jobs.setStage).mockResolvedValue(false);
  const sent = answer({});
  await run();
  expect(sent).toEqual([`check ${LITE}`]);
  expect(jobs.finishJob).not.toHaveBeenCalled();
});
