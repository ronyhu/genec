'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';
import { isolate } from '@/core/text';
import { direction } from '@/i18n/locales';
import { MoreIcon, TrashIcon } from '../icons';
import { useAskToDelete, type Deletable } from './delete-course';

// The browser's popover is shown above everything, so the card can't cut it off. It opens below the button, towards
// the middle of the card, which depends on the course's direction. Its content follows the interface language.
// Browsers that can't place it next to the button show it in the middle of the screen.
export const CourseMenu = ({ course }: { course: Deletable }) => {
  const t = useTranslations('home');
  const locale = useLocale();
  const ask = useAskToDelete();
  const menu = useRef<HTMLDivElement>(null);
  const id = `menu-${course.id}`;
  return (
    <>
      <button
        popoverTarget={id}
        lang={locale}
        aria-label={t('menu', { title: isolate(course.title) })}
        style={{ anchorName: `--${id}` }}
        className="grid size-11 place-items-center rounded-[10px] text-muted hover:bg-soft hover:text-ink lg:size-9"
      >
        <MoreIcon />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        style={{ positionAnchor: `--${id}` }}
        className="m-auto rounded-xl border border-line bg-panel p-1 text-ink shadow-popover supports-[position-area:top]:inset-auto supports-[position-area:top]:mx-0 supports-[position-area:top]:my-1 supports-[position-area:top]:[position-try-fallbacks:flip-block,flip-inline] ltr:[position-area:bottom_span-left] rtl:[position-area:bottom_span-right]"
      >
        <div lang={locale} dir={direction(locale)}>
          <button
            onClick={() => {
              menu.current?.hidePopover(); // returns the focus to the button, where the dialog will return it too
              ask(course);
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-[15px] hover:bg-soft lg:min-h-10"
          >
            <TrashIcon />
            {t('delete.button')}
          </button>
        </div>
      </div>
    </>
  );
};
