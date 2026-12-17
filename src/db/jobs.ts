// The worker's side of the database. It works for every user, so it must never import current-user.
import { and, asc, eq, lt, or, sql } from 'drizzle-orm';
import type { Draft } from '@/core/onboarding';
import { nextReset, syllabusSchema, type JobProblem, type JobStage, type Syllabus } from '@/core/syllabus';
import { getDatabase } from './client';
import { courseAnswers, courses, generationJobs, syllabuses } from './schema';
import { toDraft } from './to-draft';

export type Job = typeof generationJobs.$inferSelect;
export const HISTORY = 20; // how many edits can be undone

// Gemini is sometimes overloaded for many minutes, so the waits between tries grow, up to 5 minutes.
// Tests set RETRY_SECONDS=1 to wait less. The app and the worker must use the same value.
const RETRY_SECONDS = Number(process.env.RETRY_SECONDS ?? 30);
const WAITS = [1, 4, 10, 10, 10, 10, 10, 10, 10]; // times RETRY_SECONDS: after the first try, after the second and so on
const MAX_TRIES = WAITS.length + 1;
// Each try costs one of only 20 daily requests. After this many, the learner decides what to do.
const MAX_TRIES_HYDROGEN = 4;

export const nextTry = ({ tries, updatedAt }: Pick<Job, 'tries' | 'updatedAt'>) =>
  new Date(updatedAt.getTime() + RETRY_SECONDS * 1000 * WAITS[Math.min(Math.max(tries, 1), WAITS.length) - 1]);
// The same times, for the database.
const hasWaited = lt(generationJobs.updatedAt, sql`now() - ${RETRY_SECONDS} * (${sql.raw(`array[${WAITS}]`)})[least(${generationJobs.tries}, ${sql.raw(`${WAITS.length}`)})] * interval '1 second'`);

// What a learner should know about work that goes on. `late`: it waits for its first turn. `slow`: a try failed, and more follow.
// `paused`: nobody has worked on it for longer than any stage can take, so the worker is probably stopped. It goes on when the worker is back.
export type Pace = 'normal' | 'late' | 'slow' | 'paused';
const LATE = 15_000; // the worker normally takes a job within a second of its time, unless it's busy with another one
export const ABANDONED = 10 * 60_000;
export const getPace = ({ status, tries, updatedAt }: Pick<Job, 'status' | 'tries' | 'updatedAt'>, now = new Date()): Pace => {
  const waits = status === 'queued';
  const idle = now.getTime() - (waits && tries > 0 ? nextTry({ tries, updatedAt }) : updatedAt).getTime();
  if (idle > ABANDONED) return 'paused';
  if (tries > (waits ? 0 : 1)) return 'slow';
  return waits && idle > LATE ? 'late' : 'normal';
};

// At the daily limit, trying again has to wait for the reset.
export const isLimited = ({ problem, updatedAt }: Pick<Job, 'problem' | 'updatedAt'>, now = new Date()) => problem === 'daily_limit' && now < nextReset(updatedAt);
// Only when writing failed: the simpler model also does the safety checks, so it can't help if those failed.
export const canUseQuick = ({ stage, quick, problem }: Pick<Job, 'stage' | 'quick' | 'problem'>) => stage === 'writing' && !quick && problem !== 'not_allowed';

// Only writing with the better model uses the small limit. The other steps and the simpler model can be more patient.
const isLastTry = sql`${generationJobs.tries} >= case when ${generationJobs.stage} = 'writing' and not ${generationJobs.quick} then ${sql.raw(`${MAX_TRIES_HYDROGEN}`)} else ${sql.raw(`${MAX_TRIES}`)} end`;
const waitOrFail = {
  status: sql`case when ${isLastTry} then 'failed' else 'queued' end`,
  problem: sql`case when ${isLastTry} then 'unavailable' end`,
};

// Takes the oldest job that doesn't have to wait anymore.
// "skip locked" means that two workers never take the same one.
export const takeJob = (): Promise<Job | null> =>
  getDatabase().transaction(async (tx) => {
    const [job] = await tx.select().from(generationJobs).where(and(eq(generationJobs.status, 'queued'), or(eq(generationJobs.tries, 0), hasWaited))).orderBy(asc(generationJobs.createdAt)).limit(1).for('update', { skipLocked: true });
    if (!job) return null;
    // Another try keeps the stage it reached, although it first checks the answers again. Otherwise the progress would jump back.
    const [taken] = await tx
      .update(generationJobs)
      .set({ status: 'running', stage: job.stage ?? 'checking', tries: job.tries + 1, updatedAt: new Date() })
      .where(eq(generationJobs.id, job.id))
      .returning();
    return taken;
  });

// Jobs left running by a worker that stopped go back to the queue. After a few times, something is wrong with the job itself.
// A running worker updates its job at every stage, so an old time means that nobody is working on it.
export const recoverJobs = async (before: Date) => {
  const abandoned = and(eq(generationJobs.status, 'running'), lt(generationJobs.updatedAt, before));
  await getDatabase().update(generationJobs).set({ ...waitOrFail, updatedAt: new Date() }).where(abandoned);
};

const isMine = (job: Job) => and(eq(generationJobs.id, job.id), eq(generationJobs.status, 'running'), eq(generationJobs.tries, job.tries));

// False when the job was cancelled, for example because an answer changed.
export const setStage = async (job: Job, stage: JobStage) => {
  const rows = await getDatabase().update(generationJobs).set({ stage, updatedAt: new Date() }).where(isMine(job)).returning({ id: generationJobs.id });
  return rows.length > 0;
};

// For problems that usually pass, such as a busy Gemini. After the last try, the job fails.
// `stage` is where this try really failed. The saved one can be further, because the progress never goes back while work goes on.
export const tryLater = (job: Job, stage: JobStage) =>
  job.tries >= (stage === 'writing' && !job.quick ? MAX_TRIES_HYDROGEN : MAX_TRIES)
    ? failJob(job, 'unavailable', stage)
    : getDatabase().update(generationJobs).set({ status: 'queued', updatedAt: new Date() }).where(isMine(job));

export const keepResult = (job: Job, result: NonNullable<Job['result']>) =>
  getDatabase().update(generationJobs).set({ result, stage: 'reviewing', updatedAt: new Date() }).where(isMine(job)).returning({ id: generationJobs.id });

// The stage tells whether the simpler model can help.
export const failJob = (job: Job, problem: JobProblem, stage: JobStage) =>
  getDatabase().update(generationJobs).set({ status: 'failed', problem, stage, ...(problem === 'not_allowed' ? { result: null } : {}), updatedAt: new Date() }).where(isMine(job));

// When the worker is stopped in the middle, the job goes back to the queue and doesn't count as a try.
// It keeps its stage, so the progress doesn't go back.
export const releaseJob = (job: Job) =>
  getDatabase().update(generationJobs).set({ status: 'queued', tries: job.tries - 1, updatedAt: new Date() }).where(isMine(job));

export const loadJobCourse = async (courseId: string): Promise<{ draft: Draft; syllabus: Syllabus | null; version: number } | null> => {
  const db = getDatabase();
  const [course] = await db.select({ id: courses.id, subject: courses.subject }).from(courses).where(and(eq(courses.id, courseId), eq(courses.status, 'onboarding')));
  if (!course) return null;
  const answers = await db.select().from(courseAnswers).where(eq(courseAnswers.courseId, courseId));
  const [row] = await db.select({ content: syllabuses.content, version: syllabuses.version }).from(syllabuses).where(eq(syllabuses.courseId, courseId));
  return { draft: toDraft(course, answers), syllabus: row ? syllabusSchema.parse(row.content) : null, version: row?.version ?? 0 };
};

// Saves the result and ends the job, unless it was cancelled in the meantime.
export const finishJob = (job: Job, content: Syllabus, change: { summary: string; ids: string[] } | null) =>
  getDatabase().transaction(async (tx) => {
    await tx.select({ id: courses.id }).from(courses).where(eq(courses.id, job.courseId)).for('update'); // the same order of locks as the app
    const done = await tx.delete(generationJobs).where(isMine(job)).returning({ id: generationJobs.id });
    if (done.length === 0) return;
    const [old] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, job.courseId));
    const history = old ? [...old.history, old.content].slice(-HISTORY) : [];
    await tx
      .insert(syllabuses)
      .values({ courseId: job.courseId, content, history, change })
      .onConflictDoUpdate({ target: syllabuses.courseId, set: { content, history, change, version: sql`${syllabuses.version} + 1` } });
  });
