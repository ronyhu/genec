// The tables. After a change here, run `npm run db:generate` to create a migration, and commit both.
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { FEEDBACK } from '../core/feedback';
import type { TailoredQuestion } from '../core/onboarding';
import type { Syllabus } from '../core/syllabus';

const id = () => uuid('id').primaryKey().defaultRandom();
const position = () => integer('position').notNull(); // order within the parent, from 1
const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable('users', {
  id: id(),
  name: text('name'),
  locale: text('locale', { enum: ['he', 'en'] }).notNull().default('he'),
  theme: text('theme', { enum: ['light', 'dark'] }).notNull().default('light'),
});

// Course content. Deleting a course deletes everything below it.

export const courses = pgTable('courses', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  goal: text('goal'),
  language: text('language').notNull(),
  status: text('status', { enum: ['onboarding', 'active'] }).notNull().default('active'), // onboarding: still answering questions
  createdAt: timestamptz('created_at').notNull().defaultNow(),
}, (table) => [index().on(table.userId)]);

// One row per onboarding question. Questions written for the subject also keep their text here.
export const courseAnswers = pgTable('course_answers', {
  id: id(),
  courseId: uuid('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
  question: text('question').notNull(), // a key from core/onboarding
  tailored: jsonb('tailored').$type<TailoredQuestion>(),
  selected: jsonb('selected').$type<string[]>(), // null until answered
  text: text('text').notNull().default(''),
}, (table) => [unique().on(table.courseId, table.question)]);

// The syllabus until it's approved. Then it becomes modules and lessons, and this row is deleted.
// It's one document, because every edit and undo replaces all of it.
export const syllabuses = pgTable('syllabuses', {
  courseId: uuid('course_id').primaryKey().references(() => courses.id, { onDelete: 'cascade' }),
  content: jsonb('content').$type<Syllabus>().notNull(),
  history: jsonb('history').$type<Syllabus[]>().notNull().default([]), // earlier versions, for undo
  version: integer('version').notNull().default(1), // goes up with every change, so approving an older view is refused
  change: jsonb('change').$type<{ summary: string; ids: string[] }>(), // what AI changed last, until the next edit
});

// Work for the background worker. A finished job is deleted, and a failed one stays until it's tried again.
export const generationJobs = pgTable('generation_jobs', {
  id: id(),
  courseId: uuid('course_id').notNull().unique().references(() => courses.id, { onDelete: 'cascade' }), // one at a time for each course
  kind: text('kind', { enum: ['syllabus', 'change'] }).notNull(),
  request: text('request').notNull().default(''), // the change the learner asked for
  quick: boolean('quick').notNull().default(false), // the learner chose the simpler model, because the better one wasn't available
  status: text('status', { enum: ['queued', 'running', 'failed'] }).notNull().default('queued'),
  stage: text('stage', { enum: ['checking', 'writing', 'reviewing'] }),
  problem: text('problem', { enum: ['not_allowed', 'unavailable', 'daily_limit'] }),
  // Written, but not reviewed yet. Never shown. It saves writing it again when only the review failed.
  result: jsonb('result').$type<{ syllabus: Syllabus; summary: string; version: number }>(),
  tries: integer('tries').notNull().default(0),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
  updatedAt: timestamptz('updated_at').notNull().defaultNow(),
}, (table) => [index().on(table.status, table.createdAt)]);

export const modules = pgTable('modules', {
  id: id(),
  courseId: uuid('course_id').notNull().references(() => courses.id, { onDelete: 'cascade' }),
  position: position(),
  title: text('title').notNull(),
  reason: text('reason').notNull(),
}, (table) => [unique().on(table.courseId, table.position)]);

export const lessons = pgTable('lessons', {
  id: id(),
  moduleId: uuid('module_id').notNull().references(() => modules.id, { onDelete: 'cascade' }),
  position: position(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  deeper: boolean('deeper').notNull().default(false), // the learner asked for more depth
  status: text('status', { enum: ['planned', 'ready'] }).notNull().default('planned'),
  content: jsonb('content').$type<unknown[]>(), // blocks, checked by core/lessons when read
}, (table) => [
  unique().on(table.moduleId, table.position),
  check('ready_lessons_have_content', sql`${table.status} <> 'ready' or ${table.content} is not null`),
]);

export const exercises = pgTable('exercises', {
  id: id(),
  lessonId: uuid('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  position: position(),
  type: text('type').notNull(),
  content: jsonb('content').$type<Record<string, unknown>>().notNull(), // depends on the type
}, (table) => [unique().on(table.lessonId, table.position)]);

export const sources = pgTable('sources', {
  id: id(),
  lessonId: uuid('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  position: position(),
  title: text('title').notNull(),
  url: text('url').notNull(),
  language: text('language').notNull(),
  reason: text('reason').notNull(),
}, (table) => [unique().on(table.lessonId, table.position)]);

export const projects = pgTable('projects', {
  id: id(),
  courseId: uuid('course_id').notNull().unique().references(() => courses.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  brief: text('brief').notNull(),
});

// Personal activity. Each row has its own user, so courses could be shared one day.

export const lessonProgress = pgTable('lesson_progress', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  lessonId: uuid('lesson_id').notNull().references(() => lessons.id, { onDelete: 'cascade' }),
  startedAt: timestamptz('started_at').notNull().defaultNow(),
  completedAt: timestamptz('completed_at'),
  feedback: text('feedback', { enum: FEEDBACK }), // null until the learner chooses
}, (table) => [unique().on(table.userId, table.lessonId), index().on(table.lessonId)]);

export const exerciseAttempts = pgTable('exercise_attempts', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  exerciseId: uuid('exercise_id').notNull().references(() => exercises.id, { onDelete: 'cascade' }),
  answer: jsonb('answer').notNull(), // depends on the exercise type
  correct: boolean('correct').notNull(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
}, (table) => [index().on(table.userId, table.exerciseId, table.createdAt), index().on(table.exerciseId)]);
