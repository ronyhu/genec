// The syllabus of a course that isn't approved yet. Pass only drafts from drafts.ts, which checks whose course it is.
import { and, eq, inArray } from 'drizzle-orm';
import { cache } from 'react';
import type { Draft } from '@/core/onboarding';
import { applyEdit, chosenModules, syllabusSchema, type JobProblem, type JobStage, type Syllabus, type SyllabusEdit } from '@/core/syllabus';
import { getDatabase, type Database } from './client';
import { HISTORY } from './jobs';
import { courses, generationJobs, lessons, modules, projects, syllabuses } from './schema';

export type SyllabusJob = { kind: 'syllabus' | 'change'; status: 'queued' | 'running' | 'failed'; stage: JobStage | null; problem: JobProblem | null; request: string; quick: boolean; tries: number; updatedAt: Date };
export type SyllabusState = {
  syllabus: Syllabus | null;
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
    canUndo: Boolean(row?.history.length),
    change: row?.change ?? null,
    job: job ? { kind: job.kind, status: job.status, stage: job.stage, problem: job.problem, request: job.request, quick: job.quick, tries: job.tries, updatedAt: job.updatedAt } : null,
  };
};
export const getSyllabus = cache(getLatestSyllabus);

// For the cards on the home page.
export const getSyllabusStatuses = async (drafts: Draft[]) => {
  const ids = drafts.map((draft) => draft.id);
  const statuses = new Map<string, 'building' | 'failed' | 'ready'>();
  if (ids.length === 0) return statuses;
  const db = getDatabase();
  const [jobs, ready] = await Promise.all([
    db.select({ id: generationJobs.courseId, status: generationJobs.status }).from(generationJobs).where(inArray(generationJobs.courseId, ids)),
    db.select({ id: syllabuses.courseId }).from(syllabuses).where(inArray(syllabuses.courseId, ids)),
  ]);
  for (const job of jobs) statuses.set(job.id, job.status === 'failed' ? 'failed' : 'building');
  for (const { id } of ready) statuses.set(id, 'ready'); // a change that's still being made doesn't hide the syllabus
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
    await tx.delete(generationJobs).where(eq(generationJobs.courseId, courseId));
    await tx.insert(generationJobs).values({ courseId, kind, request, quick });
    return true;
  });

export const dismissFailedJob = (courseId: string) =>
  getDatabase().delete(generationJobs).where(and(eq(generationJobs.courseId, courseId), eq(generationJobs.status, 'failed')));

// `check` sees the syllabus as it is when saving. It stops the edit when that isn't what was judged.
export const editSyllabus = (courseId: string, edit: SyllabusEdit, check: (current: Syllabus) => boolean = () => true) =>
  withCourse(courseId, async (tx) => {
    if (await isBusy(tx, courseId)) return false;
    const [row] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, courseId));
    const current = row && syllabusSchema.parse(row.content);
    const content = current && check(current) && applyEdit(current, edit);
    if (!content) return false;
    await tx.update(syllabuses).set({ content, history: [...row.history, row.content].slice(-HISTORY), change: null }).where(eq(syllabuses.courseId, courseId));
    return true;
  });

export const undoEdit = (courseId: string) =>
  withCourse(courseId, async (tx) => {
    if (await isBusy(tx, courseId)) return false;
    const [row] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, courseId));
    const content = row?.history.at(-1);
    if (!content) return false;
    await tx.update(syllabuses).set({ content, history: row.history.slice(0, -1), change: null }).where(eq(syllabuses.courseId, courseId));
    return true;
  });

// Turns the syllabus into the course. Nothing is written yet, so every lesson starts as planned.
export const approveSyllabus = (courseId: string, approved: Syllabus) =>
  withCourse(courseId, async (tx) => {
    if (await isBusy(tx, courseId)) return false;
    const [row] = await tx.select().from(syllabuses).where(eq(syllabuses.courseId, courseId));
    if (!row || JSON.stringify(syllabusSchema.parse(row.content)) !== JSON.stringify(approved)) return false;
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
