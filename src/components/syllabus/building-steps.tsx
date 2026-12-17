import { getTranslations } from 'next-intl/server';
import type { JobStage } from '@/core/syllabus';
import { PathStep } from '../course/path-step';
import { SlowNotice } from './slow-notice';

// The stages are real: the worker reports each one when it starts.
export const STAGES = ['checking', 'writing', 'reviewing'] as const;

// `slow` means that a try failed and more follow. Nothing on the screen stops then, because the work goes on.
// `stuck` means that nothing happens although it should, such as when the worker isn't running.
export const BuildingSteps = async ({ stage, slow, stuck, note }: { stage: JobStage | null; slow: boolean; stuck: boolean; note: string | null }) => {
  const t = await getTranslations('syllabus.building');
  const current = stage ? STAGES.indexOf(stage) : 0;
  return (
    <div role="status" className="flex flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      {slow && note && <SlowNotice text={note} />}
      <ol>
        {STAGES.map((name, index) => (
          <PathStep key={name} state={index < current ? 'done' : index === current ? 'current' : 'ahead'} last={index === STAGES.length - 1}>
            <p className={`pt-4.5 pb-2 text-base leading-snug ${index === current ? `font-semibold ${stuck ? '' : 'motion-safe:animate-pulse'}` : index > current ? 'text-muted' : ''}`}>{t(name)}</p>
          </PathStep>
        ))}
      </ol>
      {!slow && note && <p className="max-w-prose text-[15px] text-muted"><bdi>{note}</bdi></p>}
    </div>
  );
};
