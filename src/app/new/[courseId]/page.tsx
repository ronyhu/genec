import type { Metadata } from 'next';
import Link from 'next/link';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { describeQuestion, languageName } from '@/components/onboarding/describe-question';
import { BuildSyllabus } from '@/components/syllabus/build-syllabus';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { nextQuestion, questionKeys, type QuestionKey } from '@/core/onboarding';
import { getDraft } from '@/db/drafts';
import { getSyllabus } from '@/db/syllabuses';
import { buildSyllabus } from './syllabus/actions';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('onboarding'))('summary.title') });

const SummaryPage = async ({ params }: PageProps<'/new/[courseId]'>) => {
  const draft = await getDraft((await params).courseId);
  if (!draft) notFound();
  const next = nextQuestion(draft);
  if (next) redirect(`/new/${draft.id}/${next}`);

  const { syllabus, job } = await getSyllabus(draft);
  const started = Boolean(syllabus || job);
  const t = await getTranslations('onboarding');
  const format = await getFormatter();
  const locale = await getLocale();
  const describeAnswer = (key: QuestionKey) => {
    const question = describeQuestion(t, locale, draft, key);
    const { selected, text } = draft.answers[key]!;
    const parts = selected.map((value) => (key === 'language' ? languageName(value, locale) : question?.options.find((option) => option.value === value)?.label ?? value));
    if (text) parts.push(question?.textKind === 'date' ? t('until', { date: format.dateTime(new Date(`${text}T12:00:00Z`), { dateStyle: 'long', timeZone: 'UTC' }) }) : text);
    return parts;
  };

  return (
    <Panel>
      <PageHeader compact title={t('summary.title')} description={t('summary.text')} />
      <div className="flex w-full max-w-200 flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <dl className="divide-y divide-line rounded-[14px] border border-line bg-panel px-4 shadow-raised sm:px-5">
          <Row label={t('names.subject')} value={[draft.subject]} note={t('summary.subjectFixed')} />
          {questionKeys(draft).map((key) => {
            const value = describeAnswer(key);
            return (
              <Row key={key} label={t(`names.${key}`)} value={value.length ? value : [t('summary.empty')]}>
                <Link href={`/new/${draft.id}/${key}`} aria-label={`${t('summary.edit')}: ${t(`names.${key}`)}`} className="-me-2 flex min-h-11 shrink-0 items-center rounded-[10px] px-2 text-[15px] font-semibold text-accent-ink hover:underline">
                  {t('summary.edit')}
                </Link>
              </Row>
            );
          })}
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          {started && <Link href={`/new/${draft.id}/syllabus`} className="flex min-h-11 items-center rounded-[10px] bg-accent px-6 text-[15px] font-bold text-on-accent">{t('summary.open')}</Link>}
          <BuildSyllabus label={t(started ? 'summary.rebuild' : 'summary.build')} secondary={started} build={buildSyllabus.bind(null, draft.id)} />
        </div>
        {syllabus && <p className="-mt-3 max-w-prose text-[15px] text-muted">{t('summary.rebuildHint')}</p>}
      </div>
    </Panel>
  );
};

const Row = ({ label, value, note, children }: { label: string; value: string[]; note?: string; children?: React.ReactNode }) => (
  <div className="flex items-center gap-4 py-2">
    <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-x-4 sm:flex-row sm:items-center sm:justify-start">
      <dt className="shrink-0 text-[15px] text-muted sm:w-32">{label}</dt>
      <dd className="min-w-0 flex-1 text-base leading-normal wrap-anywhere">{value.map((part, index) => <span key={index}>{index > 0 && <span aria-hidden="true"> · </span>}<bdi>{part}</bdi></span>)}</dd>
    </div>
    {note && <p className="text-sm text-muted">{note}</p>}
    {children}
  </div>
);

export default SummaryPage;
