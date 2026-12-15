import { direction } from '@/i18n/locales';

// The large surface that holds a page. It fills the window and lets the background light through.
// Pass a language when the content isn't in the interface language.
export const Panel = ({ children, lang }: { children: React.ReactNode; lang?: string }) => {
  return (
    <div lang={lang} dir={lang && direction(lang)} className="flex w-full min-w-0 flex-col overflow-clip rounded-2xl border border-sheet-edge bg-sheet shadow-sheet">{children}</div>
  );
};
