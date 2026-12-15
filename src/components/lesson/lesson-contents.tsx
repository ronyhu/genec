import { getTranslations } from 'next-intl/server';
import type { LessonContent } from '@/core/lessons/lesson';

// Links to the parts of the lesson. Only shown where there's room beside the text.
export const LessonContents = async ({ content }: { content: LessonContent }) => {
  const t = await getTranslations('lesson');
  const links = content.blocks.flatMap((block, index) => ('heading' in block && block.heading ? [{ href: `#part-${index + 1}`, label: block.heading }] : []));
  if (content.exercises.length > 0) links.push({ href: '#practice', label: t('practice') });
  if (content.sources.length > 0) links.push({ href: '#sources', label: t('sources') });
  return (
    <nav aria-labelledby="in-this-lesson" className="sticky top-10 hidden max-h-[calc(100dvh-5rem)] flex-col gap-2 self-start overflow-y-auto xl:flex">
      <h2 id="in-this-lesson" className="text-[15px] font-semibold">{t('inThisLesson')}</h2>
      <ul className="flex flex-col">
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} className="block py-1.5 text-[15px] leading-snug text-muted hover:text-ink">{link.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
