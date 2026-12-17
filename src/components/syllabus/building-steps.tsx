import { getTranslations } from 'next-intl/server';
import type { JobStage } from '@/core/syllabus';
import type { Pace } from '@/db/jobs';
import { PathStep } from '../course/path-step';
import { WorkNotice } from './work-notice';

// The stages are real: the worker reports each one when it starts.
export const STAGES = ['checking', 'writing', 'reviewing'] as const;

// The notice comes after the steps, so the progress is first and doesn't move when the notice appears.
// When the work is paused, the page's title says so.
export const BuildingSteps = async ({ stage, pace }: { stage: JobStage | null; pace: Pace }) => {
  const t = await getTranslations('syllabus.building');
  const current = stage ? STAGES.indexOf(stage) : 0;
  return (
    <div role="status" className="flex flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <ol>
        {STAGES.map((name, index) => (
          <PathStep key={name} state={index < current ? 'done' : index === current ? 'current' : 'ahead'} last={index === STAGES.length - 1}>
            <p className={`pt-4.5 pb-2 text-base leading-snug ${index === current ? `font-semibold ${pace === 'paused' ? '' : 'motion-safe:animate-pulse'}` : index > current ? 'text-muted' : ''}`}>{t(name)}</p>
          </PathStep>
        ))}
      </ol>
      {(pace === 'late' || pace === 'slow') && <WorkNotice pace={pace} />}
    </div>
  );
};
