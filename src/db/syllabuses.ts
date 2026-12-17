// The syllabus of a course that isn't approved yet. Pass only drafts from drafts.ts, which checks whose course it is.
import { and, eq, inArray } from 'drizzle-orm';
import { cache } from 'react';
import { typedTexts, type Draft } from '@/core/onboarding';
import { applyEdit, chosenModules, syllabusSchema, typedTitles, type JobProblem, type JobStage, type Syllabus, type SyllabusEdit } from '@/core/syllabus';
import { getDatabase, type Database } from './client';
import { HISTORY } from './jobs';
import { courseAnswers, courses, generationJobs, lessons, modules, projects, syllabuses } from './schema';
import { toDraft } from './to-draft';

export type SyllabusJob = { kind: 'syllabus' | 'change'; status: 'queued' | 'running' | 'failed'; stage: JobStage | null; problem: JobProblem | null; request: string; quick: boolean; tries: number; updatedAt: Date };
export type SyllabusState = {
  syllabus: Syllabus | null;
  version: number;
  canUndo: boolean;
  change: { summary: string; ids: string[] } | null;
  job: SyllabusJob | null;
};

export const getLatestSyllabus = async (draft: Draft): Promise<SyllabusState> => {
  const db = getDatabase();
  const [[row], [job]] = await Promise.all([
    db.select().from(syllabuses).where(eq(syllabuses.courseId, draft.id)),
    db.select().from(generationJobs).where(eq(generationJobs.courseId, draft.id)),
  ]);
  return {
    syllabus: row ? syllabusSchema.parse(row.content) : null,
    version: row?.version ?? 0,
    canUndo: Boolean(row?.history.length),
    change: row?.change ?? null,
    job: job ? { kind: job.kind, status: job.status, stage: job.stage, problem: job.problem, request: job.request, quick: job.quick, tries: job.tries, updatedAt: job.updatedAt } : null,
  };
};
export const getSyllabus = cache(getLatestSyllabus);

// Without a stage, the work waits to start. `slow` means that a try failed and it's taking longer: the work goes on,
// also between two tries, so the progress stays as it is.
export type SyllabusStatus = { state: 'building'; stage: JobStage | null; slow: boolean } | { state: 'failed' | 'ready' };

// For the cards on the home page.
export const getSyllabusStatuses = async (drafts: Draft[]) => {
  const ids = drafts.map((draft) => draft.id);
  const statuses = new Map<string, SyllabusStatus>();
  if (ids.length === 0) return statuses;
  // One query, because between two the worker could finish: no job anymore, no syllabus yet, and the page would stop updating.
  const rows = await getDatabase()
    .select({ id: courses.id, ready: syllabuses.courseId, kind: generationJobs.kind, status: generationJobs.status, stage: generationJobs.stage, tries: generationJobs.tries })
    .from(courses)
    .leftJoin(generationJobs, eq(generationJobs.courseId, courses.id))
    .leftJoin(syllabuses, eq(syllabuses.courseId, courses.id))
    .where(inArray(courses.id, ids));
  for (const { id, ready, kind, status, stage, tries } of rows) {
    const busy = status === 'queued' || status === 'running';
    // Like the syllabus screen: a change that's still being made doesn't hide the syllabus, but building a new one does.
    if (busy && (kind === 'syllabus' || !ready)) statuses.set(id, { state: 'building', stage: status === 'queued' && (tries ?? 0) <= 0 ? null : stage ?? 'checking', slow: (tries ?? 0) > (status === 'running' ? 1 : 0) });
    else if (ready) statuses.set(id, { state: 'ready' });
    else if (status === 'failed') statuses.set(id, { state: 'failed' });
  }
  return statuses;
};

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

// Everything that changes a syllabus first locks its course, so two changes never mix.
const withCourse = <Result>(courseId: string, work: (tx: Transaction) => Promise<Result>) =>
  getDatabase().transaction(async (tx) => {
    const [course] = await tx.select({ id: courses.id }).from(courses).where(and(eq(courses.id, courseId), eq(courses.status, 'onboarding'))).for('update');
    return course ? work(tx) : null;
  });

const isBusy = async (tx: Transaction, courseId: string) => {
  const [job] = await tx.select({ status: generationJobs.status }).from(generationJobs).where(eq(generationJobs.courseId, courseId));
  return job !== undefined && job.status !== 'failed';
};

// Does nothing when work is already running, so a double click starts it once.
export const startJob = (courseId: string, kind: 'syllabus' | 'change', request = '', quick = false) =>
  withCourse(courseId, async (tx) => {
    if (await isBusy(tx, courseId)) return false;
    const [failed] = await tx.delete(generationJobs).where(eq(generationJobs.courseId, courseId)).returning();
    const result = failed?.kind === kind && failed.request === request ? failed.result : null; // only its review failed
    await tx.insert(generationJobs).values({ courseId, kind, request, quick, result });
    return true;
  });

export const dismissFailedJob = (courseId: string) =>
  getDatabase().delete(generationJobs).where(and(eq(generationJobs.courseId, courseId), eq(generationJobs.status, 'failed')));

// Whether what the learner wrote is still what was judged.
const isStillJudged = async (tx: Transaction, judged: Draft) => {
  const now = toDraft(judged, await tx.select().from(courseAnswers).where(eq(courseAnswers.courseId, judged.id)));
  return JSON.stringify(typedTexts(now)) === JSON.stringify(typedTexts(judged));
};

// `judged` is needed when the edit contains text from the learner: what it was checked together with.
export const editSyllabus = (courseId: string, edit: SyllabusEdit, judged?: { draft: Draft; titles: string[] }) =>
  withCourse(courseId, async (tx) => {
    if (await isBusy(tx, courseId)) return false;
    const [row] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, courseId));
    const current = row && syllabusSchema.parse(row.content);
    if (!current) return false;
    if (judged && (JSON.stringify(typedTitles(current)) !== JSON.stringify(judged.titles) || !(await isStillJudged(tx, judged.draft)))) return false;
    const content = applyEdit(current, edit);
    if (!content) return false;
    await tx.update(syllabuses).set({ content, history: [...row.history, row.content].slice(-HISTORY), change: null, version: row.version + 1 }).where(eq(syllabuses.courseId, courseId));
    return true;
  });

export const undoEdit = (courseId: string, version: number) =>
  withCourse(courseId, async (tx) => {
    if (await isBusy(tx, courseId)) return false;
    const [row] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, courseId));
    const content = row?.history.at(-1);
    if (!content || row.version !== version) return false; // another tab changed something since
    await tx.update(syllabuses).set({ content, history: row.history.slice(0, -1), change: null, version: row.version + 1 }).where(eq(syllabuses.courseId, courseId));
    return true;
  });

// Turns the syllabus into the course. Nothing is written yet, so every lesson starts as planned.
// `version` is the one that was judged, together with the answers in `draft`.
export const approveSyllabus = (draft: Draft, version: number) =>
  withCourse(draft.id, async (tx) => {
    if (await isBusy(tx, draft.id)) return false;
    const [row] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, draft.id));
    if (!row || row.version !== version || !(await isStillJudged(tx, draft))) return false;
    const courseId = draft.id;
    const approved = syllabusSchema.parse(row.content);
    const chosen = chosenModules(approved);
    if (chosen.length === 0) return false;
    for (const [index, module] of chosen.entries()) {
      const [{ id }] = await tx.insert(modules).values({ courseId, position: index + 1, title: module.title, reason: module.reason }).returning({ id: modules.id });
      await tx.insert(lessons).values(module.lessons.map((lesson, at) => ({ moduleId: id, position: at + 1, title: lesson.title, description: lesson.description, deeper: lesson.depth === 'deeper' })));
    }
    await tx.insert(projects).values({ courseId, ...approved.project });
    await tx.delete(generationJobs).where(eq(generationJobs.courseId, courseId));
    await tx.delete(syllabuses).where(eq(syllabuses.courseId, courseId));
    await tx.update(courses).set({ title: approved.title, status: 'active' }).where(eq(courses.id, courseId));
    return true;
  });
