'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useOptimistic, useRef, useState, useTransition } from 'react';
import type { SlowResult, SyllabusProblem } from '@/app/new/[courseId]/syllabus/actions';
import { MAX_LESSON_TITLE, MAX_REQUEST, MAX_LESSONS, applyEdit, countAll, countChosen, type SimpleEdit, type Syllabus, type SyllabusLesson } from '@/core/syllabus';
import { isolate } from '@/core/text';
import { direction } from '@/i18n/locales';
import { PathStep } from '../course/path-step';
import { ArrowIcon, CheckIcon, TrashIcon } from '../icons';

type Result = Promise<SyllabusProblem | null>;
type Slow = Promise<SlowResult>;
type Problem = SyllabusProblem | 'failed';
type Props = {
  courseId: string;
  syllabus: Syllabus;
  version: number;
  change: { summary: string; ids: string[] } | null; // what AI changed last
  canUndo: boolean;
  busy: boolean; // the worker is changing the syllabus now
  resetTime: string;
  notice?: React.ReactNode;
  edit: (edit: SimpleEdit) => Result;
  add: (moduleId: string, title: string) => Slow;
  undo: (version: number) => Result;
  request: (text: string) => Slow;
  approve: (version: number) => Slow;
};

const field = 'min-w-0 rounded-xl border border-line-strong bg-panel px-4 text-base outline-none focus:border-accent-ink focus:ring-4 focus:ring-accent/25 rtl:text-right';

export const SyllabusEditor = ({ courseId, syllabus: saved, version, change, canUndo, busy, resetTime, notice, edit, add, undo, request, approve }: Props) => {
  const t = useTranslations('syllabus');
  const locale = useLocale();
  // Shows an edit at once. When the server's answer arrives, its version takes over.
  const [syllabus, showEdit] = useOptimistic(saved, (current: Syllabus, next: SimpleEdit) => applyEdit(current, next) ?? current);
  const [problem, setProblem] = useState<{ at: string; problem: Problem } | null>(null); // `at` is where to show it
  const [announcement, setAnnouncement] = useState('');
  const [saving, startSaving] = useTransition();
  const [waiting, setWaiting] = useState<string[]>([]); // the forms that wait for a check
  const router = useRouter();
  const undoButton = useRef<HTMLButtonElement>(null);
  const modules = syllabus.modules;
  const count = countChosen(syllabus);
  const all = countAll(syllabus);
  const approving = waiting.includes('approve');
  const locked = busy || approving; // an edit made while the course is being created would be lost

  const save = (work: () => Result, next?: SimpleEdit) => {
    setProblem(null);
    startSaving(async () => {
      if (next) showEdit(next);
      const result = await work().catch(() => 'failed' as const);
      if (result) setProblem({ at: 'edit', problem: result });
    });
  };
  // Checks take seconds. They're asked for in short calls, outside a transition, so everything else keeps working meanwhile.
  const check = async (at: string, work: () => Slow, done: () => void) => {
    if (waiting.includes(at)) return;
    setProblem(null);
    setWaiting((now) => [...now, at]);
    let result: SlowResult | 'failed';
    do result = await work().catch(() => 'failed' as const);
    while (result === 'working');
    if (result === null) done();
    else setProblem({ at, problem: result });
    if (result !== null || at !== 'approve') setWaiting((now) => now.filter((name) => name !== at));
  };
  const changeItem = (next: SimpleEdit, title: string) => {
    save(() => edit(next), next);
    if (next.type === 'remove') requestAnimationFrame(() => undoButton.current?.focus());
    if (next.type !== 'move') return;
    setAnnouncement(t('moved', { title }));
    // Moving an item can make it lose focus, and its button may be disabled at the edge.
    const suffix = next.by === -1 ? ['up', 'down'] : ['down', 'up'];
    requestAnimationFrame(() => {
      const button = suffix.map((name) => document.getElementById(`${next.id}-${name}`) as HTMLButtonElement | null).find((item) => item && !item.disabled);
      button?.focus();
    });
  };
  const openCourse = () => {
    router.replace(`/courses/${courseId}`);
    router.refresh(); // so Back shows the home page with the new course
  };
  const showProblem = (at: string) => problem?.at === at && (
    <p className="text-[15px] leading-relaxed text-accent-ink"><bdi dir={direction(locale)}>{t(`problems.${problem.problem}`, { time: resetTime, max: MAX_LESSONS })}</bdi></p>
  );

  const controls = (id: string, title: string, first: boolean, last: boolean, only: boolean) => (
    <span className="-me-2 flex shrink-0">
      <IconButton id={`${id}-up`} label={t('up', { title })} disabled={first} onClick={() => changeItem({ type: 'move', id, by: -1 }, title)}><ArrowIcon /></IconButton>
      <IconButton id={`${id}-down`} label={t('down', { title })} disabled={last} onClick={() => changeItem({ type: 'move', id, by: 1 }, title)}><ArrowIcon className="rotate-180" /></IconButton>
      <IconButton label={t('remove', { title })} disabled={only} onClick={() => changeItem({ type: 'remove', id }, title)}><TrashIcon /></IconButton>
    </span>
  );
  const changed = (id: string) => change?.ids.includes(id) && <span className="shrink-0 rounded-full border border-accent-ink px-2 text-[13px] font-semibold text-accent-ink"><bdi>{t('changed')}</bdi></span>;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {notice}
        {change && <p role="status" className="max-w-200 rounded-xl border border-accent-ink bg-panel p-4 text-base leading-relaxed">{change.summary}</p>}
        <p role="status" className="sr-only">{announcement}</p>
        <div role="alert" className="empty:hidden">{showProblem('edit')}</div>
        {/* A disabled fieldset turns off everything inside it while the worker is changing the syllabus. */}
        <fieldset disabled={locked} className="min-w-0 disabled:opacity-60">
          <ol className="flex max-w-240 flex-col">
            {modules.map((module, index) => (
              <PathStep key={module.id}>
                <section aria-label={module.title} className={`rounded-[14px] border bg-panel p-4 shadow-raised sm:p-5 ${change?.ids.includes(module.id) ? 'border-accent-ink' : 'border-line'}`}>
                  <div className="flex items-start gap-3">
                    <h2 className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 pt-2 font-heading text-lg leading-snug font-semibold wrap-anywhere">{index + 1}. {module.title}{changed(module.id)}</h2>
                    {controls(module.id, module.title, index === 0, index === modules.length - 1, modules.length === 1)}
                  </div>
                  <p className="mt-1 max-w-prose text-[15px] leading-relaxed text-pretty text-muted"><bdi>{t('why')}</bdi> {module.reason}</p>
                  <ol className="mt-3 flex flex-col divide-y divide-line border-y border-line empty:hidden">
                    {module.lessons.map((lesson, at) => (
                      <LessonRow key={lesson.id} lesson={lesson} number={at + 1} badge={changed(lesson.id)}
                        setDepth={(depth) => changeItem({ type: 'depth', id: lesson.id, depth }, lesson.title)}>
                        {controls(lesson.id, lesson.title, index === 0 && at === 0, index === modules.length - 1 && at === module.lessons.length - 1, all === 1)}
                      </LessonRow>
                    ))}
                  </ol>
                  <AddLesson module={module.title} pending={waiting.includes(module.id)} submit={(title, done) => check(module.id, () => add(module.id, title), done)}>
                    {showProblem(module.id)}
                  </AddLesson>
                </section>
              </PathStep>
            ))}
            <PathStep last>
              <section className="flex flex-col gap-1.5 rounded-[14px] border border-dashed border-line-strong p-4 sm:p-5">
                <ProjectLabel />
                <h2 className="font-heading text-lg leading-snug font-semibold">{syllabus.project.title}</h2>
                <p className="max-w-176 text-[15px] leading-relaxed text-pretty">{syllabus.project.brief}</p>
              </section>
            </PathStep>
          </ol>
          <ChangeRequest pending={waiting.includes('request')} submit={(text, done) => check('request', () => request(text), done)}>{showProblem('request')}</ChangeRequest>
        </fieldset>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line px-4 py-4 sm:px-6 lg:sticky lg:bottom-0 lg:z-2 lg:bg-panel/85 lg:px-8 lg:backdrop-blur-lg">
        <div className="flex flex-wrap items-center gap-x-4">
          <p className="text-[15px]"><bdi>{count > 0 ? t('count', { count }) : t('empty')}</bdi></p>
          <button ref={undoButton} disabled={(!canUndo && syllabus === saved) || locked} onClick={() => !saving && save(() => undo(version))} className="min-h-11 rounded-[10px] px-3 text-[15px] font-semibold text-accent-ink hover:bg-soft disabled:text-muted disabled:hover:bg-transparent">{t('undo')}</button>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div role="alert" className="max-w-prose empty:hidden">{showProblem('approve')}</div>
          <button disabled={locked || saving || waiting.length > 0 || count === 0} onClick={() => check('approve', () => approve(version), openCourse)} className="min-h-11 rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent disabled:bg-soft-strong disabled:text-muted">
            {t(approving ? 'approving' : 'approve')}
          </button>
        </div>
      </div>
    </div>
  );
};

const ProjectLabel = () => {
  const t = useTranslations('course');
  return <p className="text-sm text-muted"><bdi>{t('project')} <span aria-hidden="true">·</span> {t('projectOptional')}</bdi></p>;
};

const IconButton = ({ id, label, disabled, onClick, children }: { id?: string; label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" id={id} aria-label={label} title={label} disabled={disabled} onClick={onClick} className="grid size-10 place-items-center rounded-[10px] text-muted hover:bg-soft hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent lg:size-9">{children}</button>
);

const LessonRow = ({ lesson, number, badge, setDepth, children }: { lesson: SyllabusLesson; number: number; badge: React.ReactNode; setDepth: (depth: SyllabusLesson['depth']) => void; children: React.ReactNode }) => {
  const t = useTranslations('syllabus');
  const known = lesson.depth === 'known';
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3">
      <span aria-hidden="true" className="mt-1.5 grid size-7 shrink-0 place-items-center rounded-full bg-soft text-sm font-semibold">{number}</span>
      <div className={`flex min-w-0 flex-1 basis-52 flex-col gap-0.5 pt-2 ${known ? 'text-muted' : ''}`}>
        <h3 className="flex flex-wrap items-center gap-x-3 text-base leading-snug font-semibold wrap-anywhere"><span className={known ? 'line-through' : ''}>{lesson.title}</span>{badge}</h3>
        {lesson.description && <p className="text-[15px] leading-normal text-pretty text-muted">{lesson.description}</p>}
        {known && <p className="text-sm text-muted"><bdi>{t('knownNote')}</bdi></p>}
        <div className="mt-1.5 flex flex-wrap gap-2">
          {(['known', 'deeper'] as const).map((depth) => {
            const on = lesson.depth === depth;
            return (
              <button
                key={depth}
                type="button"
                aria-pressed={on}
                aria-label={`${t(depth)}: ${lesson.title}`}
                onClick={() => setDepth(on ? 'normal' : depth)}
                className={`flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm lg:min-h-8 ${on ? 'border-accent-ink font-semibold text-accent-ink' : 'border-line text-ink hover:border-line-strong'}`}
              >
                {on && <CheckIcon />}
                <bdi>{t(depth)}</bdi>
              </button>
            );
          })}
        </div>
      </div>
      {children}
    </li>
  );
};

// `submit` calls `done` only when it worked, so a refused text stays there to fix.
const AddLesson = ({ module, pending, submit, children }: { module: string; pending: boolean; submit: (title: string, done: () => void) => void; children: React.ReactNode }) => {
  const t = useTranslations('syllabus');
  const [title, setTitle] = useState('');
  return (
    <form
      className="mt-4 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (title.trim() && !pending) submit(title, () => setTitle((now) => (now === title ? '' : now))); // keeps what was typed since
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input value={title} dir={title ? 'auto' : undefined} maxLength={MAX_LESSON_TITLE} aria-label={t('addLabel', { title: isolate(module) })} placeholder={t('add')} onChange={(event) => setTitle(event.target.value)} className={`h-11 max-w-120 flex-1 basis-48 placeholder:text-muted lg:h-10 ${field}`} />
        <button disabled={!title.trim() || pending} className="min-h-11 rounded-[10px] border border-line-strong bg-panel px-4 text-[15px] font-semibold disabled:border-line disabled:text-muted lg:min-h-10">{t(pending ? 'adding' : 'add')}</button>
      </div>
      <div role="alert" className="empty:hidden">{children}</div>
    </form>
  );
};

const ChangeRequest = ({ pending, submit, children }: { pending: boolean; submit: (text: string, done: () => void) => void; children: React.ReactNode }) => {
  const t = useTranslations('syllabus.change');
  const privacy = useTranslations('onboarding')('privacy');
  const [text, setText] = useState('');
  return (
    <form
      className="mt-6 flex max-w-200 flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() && !pending) submit(text, () => setText((now) => (now === text ? '' : now)));
      }}
    >
      <div>
        <h2 className="font-heading text-lg font-semibold"><bdi>{t('title')}</bdi></h2>
        <p id="change-hint" className="text-[15px] text-muted"><bdi>{t('hint')}</bdi></p>
      </div>
      <textarea value={text} dir={text ? 'auto' : undefined} rows={2} maxLength={MAX_REQUEST} aria-label={t('label')} aria-describedby="change-hint change-privacy" onChange={(event) => setText(event.target.value)} className={`w-full resize-none py-3 leading-relaxed ${field}`} />
      <p id="change-privacy" className="text-sm text-pretty text-muted"><bdi>{privacy}</bdi></p>
      <div role="alert" className="empty:hidden">{children}</div>
      <button disabled={!text.trim() || pending} className="min-h-11 rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold disabled:border-line disabled:text-muted">{t(pending ? 'sending' : 'button')}</button>
    </form>
  );
};
