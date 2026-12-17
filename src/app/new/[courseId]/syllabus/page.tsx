import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { BuildingSteps } from '@/components/syllabus/building-steps';
import { JobProblem } from '@/components/syllabus/job-problem';
import { KeepRefreshing } from '@/components/syllabus/keep-refreshing';
import { SlowNotice } from '@/components/syllabus/slow-notice';
import { SyllabusEditor } from '@/components/syllabus/syllabus-editor';
import { nextReset } from '@/core/syllabus';
import { getDraft } from '@/db/drafts';
import { nextTry } from '@/db/jobs';
import { getSyllabus, type SyllabusJob } from '@/db/syllabuses';
import { addLesson, approve, changeItem, dismissProblem, requestChange, retryJob, undo } from './actions';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('onboarding'))('names.syllabus') });

// What to say about the work, if anything. The worker normally takes a job within a second of its time, unless it's busy or stopped.
const LATE = 15_000;
const explain = (job: SyllabusJob | null, now: Date) => {
  if (job?.status === 'running') return job.tries > 1 ? 'trying' as const : null;
  if (job?.status !== 'queued') return null;
  const isLate = now.getTime() - (job.tries > 0 ? nextTry(job) : job.updatedAt).getTime() > LATE;
  if (job.tries > 0) return isLate ? 'againLate' as const : 'again' as const;
  return isLate ? 'late' as const : null;
};
const timing = (job: SyllabusJob | null) => {
  const now = new Date();
  const reset = nextReset(job?.problem === 'daily_limit' ? job.updatedAt : now);
  return { reset, waiting: job?.problem === 'daily_limit' && now < reset, note: explain(job, now) };
};

// Always the first thing in the panel. React keeps the same element when the page changes, so screen readers announce the new text.
const Status = ({ text }: { text: string }) => <p role="status" className="sr-only">{text}</p>;

// One address for everything that can happen to a syllabus: being built, failed, or ready to shape.
const SyllabusPage = async ({ params }: PageProps<'/new/[courseId]/syllabus'>) => {
  const draft = await getDraft((await params).courseId);
  if (!draft) notFound();
  const { syllabus, version, job, change, canUndo } = await getSyllabus(draft);
  if (!syllabus && !job) redirect(`/new/${draft.id}`);

  const t = await getTranslations('syllabus');
  const { reset, waiting, note } = timing(job);
  const format = await getFormatter();
  const showTime = (time: Date) => format.dateTime(time, { hour: '2-digit', minute: '2-digit' });
  const resetTime = showTime(reset);
  const noteText = job && note && t(`building.${note}`, { time: showTime(nextTry(job)) });
  const busy = job !== null && job.status !== 'failed';
  const isSlow = note !== null && note !== 'late'; // a try failed, and more follow
  const link = 'flex min-h-11 items-center rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold';

  if (busy && (job.kind === 'syllabus' || !syllabus)) {
    return (
      <Panel>
        <Status text={t('building.title')} />
        <KeepRefreshing every={2000} />
        <PageHeader compact title={t('building.title')} description={t(isSlow ? 'building.longer' : 'building.text')} />
        <BuildingSteps stage={job.stage} slow={isSlow} stuck={note === 'late' || note === 'againLate'} note={noteText} />
      </Panel>
    );
  }
  // Only when writing failed: the simpler model also does the safety checks, so it can't help if those failed.
  const canUseQuick = job?.stage === 'writing' && !job.quick && job.problem !== 'not_allowed';
  const problem = job?.status === 'failed' && (
    <JobProblem text={t(`problems.${job.problem ?? 'unavailable'}`, { time: resetTime })} waiting={waiting} retry={retryJob.bind(null, draft.id, false)} quick={canUseQuick ? retryJob.bind(null, draft.id, true) : undefined}>
      {syllabus
        ? <form action={dismissProblem.bind(null, draft.id)}><button className={link}>{t('dismiss')}</button></form>
        : <Link href={`/new/${draft.id}`} className={link}>{t('failed.toAnswers')}</Link>}
    </JobProblem>
  );
  if (!syllabus) {
    return (
      <Panel>
        <Status text={t('failed.title')} />
        {waiting && <KeepRefreshing every={60_000} />}
        <PageHeader compact title={t('failed.title')} description={draft.subject} />
        <div className="px-4 py-8 sm:px-6 lg:px-8">{problem}</div>
      </Panel>
    );
  }
  return (
    <Panel lang={draft.answers.language?.selected[0]}>
      <Status text={t('ready')} />
      {(busy || waiting) && <KeepRefreshing every={busy ? 2000 : 60_000} />}
      <PageHeader compact label={<bdi>{t('label')}</bdi>} title={syllabus.title} description={<bdi>{t('intro')}</bdi>} />
      <SyllabusEditor
        courseId={draft.id}
        syllabus={syllabus}
        version={version}
        change={change}
        canUndo={canUndo}
        busy={busy}
        resetTime={resetTime}
        notice={busy ? (
          <div role="status">
            {isSlow && noteText
              ? <SlowNotice text={noteText} />
              : <p className="max-w-200 rounded-xl border border-dashed border-line-strong bg-panel p-4 text-base"><bdi>{noteText ?? t('change.working')}</bdi></p>}
          </div>
        ) : problem && (
          <section className="flex max-w-200 flex-col gap-2 rounded-xl border border-accent-ink bg-panel p-4">
            <h2 className="font-heading text-lg font-semibold"><bdi>{t(job?.kind === 'syllabus' ? 'failed.title' : 'change.failed')}</bdi></h2>
            {job?.request && <p className="text-[15px] text-muted"><bdi>{job.request}</bdi></p>}
            {problem}
          </section>
        )}
        edit={changeItem.bind(null, draft.id)}
        add={addLesson.bind(null, draft.id)}
        undo={undo.bind(null, draft.id)}
        request={requestChange.bind(null, draft.id)}
        approve={approve.bind(null, draft.id)}
      />
    </Panel>
  );
};

export default SyllabusPage;
