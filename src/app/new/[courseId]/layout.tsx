import { notFound } from 'next/navigation';
import { AppFrame } from '@/components/app-frame';
import { OnboardingSteps } from '@/components/onboarding/onboarding-steps';
import { getDraft } from '@/db/drafts';
import { getSyllabus } from '@/db/syllabuses';
import { discardDraft } from '../actions';

const OnboardingLayout = async ({ children, params }: LayoutProps<'/new/[courseId]'>) => {
  const draft = await getDraft((await params).courseId);
  if (!draft) notFound();
  const { syllabus, job } = await getSyllabus(draft);
  return <AppFrame navigation={<OnboardingSteps draft={draft} hasSyllabus={Boolean(syllabus || job)} discard={discardDraft.bind(null, draft.id)} />}>{children}</AppFrame>;
};

export default OnboardingLayout;
