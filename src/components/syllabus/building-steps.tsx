import { getTranslations } from 'next-intl/server';
import type { JobStage } from '@/core/syllabus';
import { PathStep } from '../course/path-step';
import { WaitingNotice } from './waiting-notice';

// The stages are real: the worker reports each one when it starts.
export const STAGES = ['checking', 'writing', 'reviewing'] as const;

// `waiting` is the time between two tries. The step where the work stopped stays marked, but without movement.
export const BuildingSteps = async ({ stage, waiting, note }: { stage: JobStage | null; waiting: boolean; note: string | null }) => {
  const t = await getTranslations('syllabus.building');
  const current = stage ? STAGES.indexOf(stage) : 0;
  return (
    <div role="status" className="flex flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {waiting && note && <WaitingNotice text={note} />}
      <ol>
        {STAGES.map((name, index) => (
          <PathStep key={name} state={index < current ? 'done' : index === current ? 'current' : 'ahead'} last={index === STAGES.length - 1}>
            <p className={`pt-4.5 pb-2 text-base leading-snug ${index === current ? `font-semibold ${waiting ? '' : 'motion-safe:animate-pulse'}` : index > current ? 'text-muted' : ''}`}>{t(name)}{waiting && index === current && <span className="font-normal text-muted"> · {t('paused')}</span>}</p>
          </PathStep>
        ))}
      </ol>
      {!waiting && note && <p className="max-w-prose text-[15px] text-muted"><bdi>{note}</bdi></p>}
    </div>
  );
};
