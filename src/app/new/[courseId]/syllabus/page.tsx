import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { BuildingSteps } from '@/components/syllabus/building-steps';
import { JobProblem } from '@/components/syllabus/job-problem';
import { KeepRefreshing } from '@/components/syllabus/keep-refreshing';
import { getResetTime } from '@/components/syllabus/reset-time';
import { SyllabusEditor } from '@/components/syllabus/syllabus-editor';
import { WorkNotice } from '@/components/syllabus/work-notice';
import { getDraft } from '@/db/drafts';
import { canUseQuick, getPace, isLimited } from '@/db/jobs';
import { getSyllabus } from '@/db/syllabuses';
import { addLesson, approve, changeItem, dismissProblem, requestChange, retryJob, undo } from './actions';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('onboarding'))('names.syllabus') });

// Always the first thing in the panel. React keeps the same element when the page changes, so screen readers announce the new text.
const Status = ({ text }: { text: string }) => <p role="status" className="sr-only">{text}</p>;

// One address for everything that can happen to a syllabus: being built, failed, or ready to shape.
const SyllabusPage = async ({ params }: PageProps<'/new/[courseId]/syllabus'>) => {
  const draft = await getDraft((await params).courseId);
  if (!draft) notFound();
  const { syllabus, version, job, change, canUndo } = await getSyllabus(draft);
  if (!syllabus && !job) redirect(`/new/${draft.id}`);

  const t = await getTranslations('syllabus');
  const resetTime = await getResetTime();
  const waiting = job !== null && isLimited(job);
  const busy = job !== null && job.status !== 'failed';
  const link = 'flex min-h-11 items-center rounded-[10px] border border-line-strong bg-panel px-5 text-[15px] font-semibold';

  if (busy && (job.kind === 'syllabus' || !syllabus)) {
    const pace = getPace(job);
    const title = t(pace === 'paused' ? 'building.pausedTitle' : 'building.title');
    return (
      <Panel>
        <Status text={title} />
        <KeepRefreshing every={2000} />
        <PageHeader compact title={title} description={t(pace === 'paused' ? 'building.paused' : 'building.text')} />
        <BuildingSteps stage={job.stage} pace={pace} />
      </Panel>
    );
  }
  // The daily limit isn't a failure: building continues at a known time, or now when the limit is over.
  const isDaily = job?.problem === 'daily_limit';
  const stoppedTitle = isDaily ? t(waiting ? 'limit.title' : 'limit.overTitle', { time: resetTime }) : t('failed.title');
  const stoppedText = isDaily ? t(waiting ? 'limit.text' : 'limit.over', { time: resetTime }) : t(`problems.${job?.problem ?? 'unavailable'}`, { time: resetTime });
  const problem = job?.status === 'failed' && (
    <JobProblem text={stoppedText} waiting={waiting} retry={retryJob.bind(null, draft.id, false)} quick={canUseQuick(job) ? retryJob.bind(null, draft.id, true) : undefined}>
      {syllabus
        ? <form action={dismissProblem.bind(null, draft.id)}><button className={link}>{t('dismiss')}</button></form>
        : <Link href={`/new/${draft.id}`} className={link}>{t('failed.toAnswers')}</Link>}
    </JobProblem>
  );
  if (!syllabus) {
    return (
      <Panel>
        <Status text={stoppedTitle} />
        {waiting && <KeepRefreshing every={60_000} />}
        <PageHeader compact title={stoppedTitle} description={draft.subject} />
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
          <div role="status"><WorkNotice pace={getPace(job)} title={t('change.working')} /></div>
        ) : problem && (
          <section className="flex max-w-200 flex-col gap-2 rounded-xl border border-accent-ink bg-panel p-4">
            <h2 className="font-heading text-lg font-semibold"><bdi>{job?.kind === 'syllabus' ? stoppedTitle : t('change.failed')}</bdi></h2>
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
