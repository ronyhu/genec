import { getTranslations } from 'next-intl/server';
import type { Course } from '@/core/course';
import { PathStep } from './path-step';

// The end of the path.
export const CourseProject = async ({ project }: { project: Course['project'] }) => {
  const t = await getTranslations('course');
  return (
    <PathStep last>
      <section className="flex flex-col gap-1.5 rounded-[14px] border border-dashed border-line-strong p-4 sm:p-5">
        <p className="text-sm text-muted"><bdi>{t('project')} <span aria-hidden="true">·</span> {t('projectOptional')}</bdi></p>
        <h2 className="font-heading text-lg leading-snug font-semibold">{project.title}</h2>
        <p className="max-w-176 text-[15px] leading-relaxed text-pretty">{project.brief}</p>
      </section>
    </PathStep>
  );
};
