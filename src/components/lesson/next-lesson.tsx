import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { LessonSummary } from '@/core/course';
import { ChevronIcon } from '../icons';

export const NextLesson = async ({ courseId, lesson }: { courseId: string; lesson: LessonSummary }) => {
  const t = await getTranslations('lesson');
  const ready = lesson.status === 'ready';
  const text = (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-sm">{t('next')}{!ready && <> <span aria-hidden="true">·</span> <bdi>{t('planned')}</bdi></>}</span>
      <span className="font-heading text-lg leading-snug font-semibold">{lesson.title}</span>
    </span>
  );
  if (!ready) return <div className="flex rounded-2xl border border-dashed border-line-strong p-5 text-muted">{text}</div>;
  return (
    <Link href={`/courses/${courseId}/lessons/${lesson.id}`} className="flex items-center gap-4 rounded-2xl bg-ink p-5 text-app">
      {text}
      <ChevronIcon className="scale-125 rtl:rotate-180" />
    </Link>
  );
};
