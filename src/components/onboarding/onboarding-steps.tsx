'use client';

// A Client Component, because it follows the current question.
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useParams, usePathname } from 'next/navigation';
import { nextQuestion, questionKeys, type Draft } from '@/core/onboarding';
import { CheckIcon } from '../icons';
import { DiscardDraft } from './discard-draft';

export const OnboardingSteps = ({ draft, hasSyllabus, discard }: { draft: Draft; hasSyllabus: boolean; discard: () => Promise<void> }) => {
  const t = useTranslations('onboarding');
  const { question: current } = useParams<{ question?: string }>();
  const next = nextQuestion(draft);
  const atSyllabus = usePathname().endsWith('/syllabus');
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 lg:min-h-0 lg:flex-col lg:items-stretch lg:overflow-y-auto">
      <p className="flex min-w-0 flex-1 flex-col px-3 lg:flex-none">
        <span className="text-sm text-muted">{t('newCourse')}</span>
        <strong className="truncate font-heading text-[17px] leading-snug font-semibold lg:whitespace-normal"><bdi>{draft.subject}</bdi></strong>
      </p>
      <nav aria-label={t('steps')} className="hidden lg:block">
        <ol className="flex flex-col">
          <li><Step state="done" label={t('names.subject')} /></li>
          {questionKeys(draft).map((key) => {
            const state = key === current ? 'current' : draft.answers[key] ? 'done' : 'ahead';
            return (
              <li key={key} className="relative before:absolute before:start-[22.25px] before:-top-2.5 before:h-5 before:w-[1.5px] before:bg-route-main">
                <Step state={state} label={t(`names.${key}`)} href={draft.answers[key] || key === next ? `/new/${draft.id}/${key}` : undefined} />
              </li>
            );
          })}
          <li className="relative before:absolute before:start-[22.25px] before:-top-2.5 before:h-5 before:w-[1.5px] before:bg-route-main">
            <Step state={atSyllabus ? 'current' : 'ahead'} label={t('names.syllabus')} href={hasSyllabus ? `/new/${draft.id}/syllabus` : undefined} />
          </li>
        </ol>
      </nav>
      <DiscardDraft discard={discard} />
    </div>
  );
};

const markers = { done: 'border-accent bg-accent text-on-accent', current: 'border-accent bg-panel', ahead: 'border-route-main bg-panel' };

const Step = ({ state, label, href }: { state: keyof typeof markers; label: string; href?: string }) => {
  const content = (
    <>
      <span aria-hidden="true" className={`relative z-1 grid size-5.5 shrink-0 place-items-center rounded-full border-[2.5px] [&_svg]:size-3.5 ${markers[state]}`}>{state === 'done' && <CheckIcon />}</span>
      {label}
    </>
  );
  const look = 'flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[15px]';
  if (!href) return <span className={`${look} ${state === 'ahead' ? 'text-muted' : ''}`}>{content}</span>;
  return <Link href={href} aria-current={state === 'current' ? 'step' : undefined} className={`${look} hover:bg-selected aria-[current=step]:bg-selected aria-[current=step]:font-semibold`}>{content}</Link>;
};
