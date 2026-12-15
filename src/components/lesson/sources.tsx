import { getLocale, getTranslations } from 'next-intl/server';
import type { Source } from '@/core/lessons/lesson';

export const Sources = async ({ sources }: { sources: Source[] }) => {
  const t = await getTranslations('lesson');
  const languages = new Intl.DisplayNames(await getLocale(), { type: 'language' });
  return (
    <section id="sources" className="flex scroll-mt-6 flex-col gap-5">
      <h2 className="font-heading text-2xl font-semibold">{t('sources')}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {sources.map((source) => (
          <li key={source.url} className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-panel p-4">
            <a href={source.url} target="_blank" rel="noreferrer" lang={source.language} className="text-[15px] leading-snug font-semibold text-accent-ink hover:underline">
              <bdi>{source.title}</bdi><span className="sr-only"> ({t('newTab')})</span>
            </a>
            <p className="text-sm leading-relaxed text-pretty text-muted">{source.reason}</p>
            <p className="text-sm text-muted"><bdi>{new URL(source.url).hostname.replace(/^www\./, '')}</bdi> <span aria-hidden="true">·</span> <bdi>{languages.of(source.language)}</bdi></p>
          </li>
        ))}
      </ul>
    </section>
  );
};
