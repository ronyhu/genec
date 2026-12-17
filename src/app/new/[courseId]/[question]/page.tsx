import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { describeQuestion } from '@/components/onboarding/describe-question';
import { PreparingQuestions } from '@/components/onboarding/preparing-questions';
import { QuestionForm } from '@/components/onboarding/question-form';
import { PageHeader } from '@/components/page-header';
import { Panel } from '@/components/panel';
import { isCore, isTailored, nextQuestion, questionKeys } from '@/core/onboarding';
import { getDraft } from '@/db/drafts';
import { answerQuestion, askGeneralQuestions, waitForQuestions } from '../../actions';

type Props = PageProps<'/new/[courseId]/[question]'>;

// Each question has its own title, because screen readers announce a new page by its title.
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const t = await getTranslations('onboarding');
  const { question } = await params;
  return { title: isCore(question) || isTailored(question) ? `${t(`names.${question}`)} · ${t('newCourse')}` : t('newCourse') };
};

const QuestionPage = async ({ params }: Props) => {
  const { courseId, question } = await params;
  const draft = await getDraft(courseId);
  if (!draft) notFound();
  const keys = questionKeys(draft);
  const key = keys.find((name) => name === question);
  if (!key) notFound();
  const next = nextQuestion(draft);
  if (!draft.answers[key] && key !== next) redirect(`/new/${draft.id}${next ? `/${next}` : ''}`); // questions come in order

  const t = await getTranslations('onboarding');
  const view = describeQuestion(t, await getLocale(), draft, key);
  const index = keys.indexOf(key);
  const label = <bdi>{t('position', { number: index + 2, total: keys.length + 1 })}</bdi>; // the subject was question 1
  if (!view) {
    return (
      <Panel>
        <PageHeader compact label={label} title={t('preparing.title')} description={t('preparing.text')} />
        <PreparingQuestions wait={waitForQuestions.bind(null, draft.id)} askGeneral={askGeneralQuestions.bind(null, draft.id)} />
      </Panel>
    );
  }
  // After everything is answered, a question is opened from the summary, so that's where "back" goes.
  const back = !next ? `/new/${draft.id}` : index > 0 ? `/new/${draft.id}/${keys[index - 1]}` : '/';
  return (
    <Panel>
      <PageHeader compact label={label} title={view.title} description={view.hint} />
      <QuestionForm key={isTailored(key) ? `${key} ${JSON.stringify(draft.tailored[key])}` : key} question={view} answer={draft.answers[key]} subject={draft.subject} back={back} save={answerQuestion.bind(null, draft.id, key)} />
    </Panel>
  );
};

export default QuestionPage;
