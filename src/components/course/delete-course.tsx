'use client';

import { useTranslations } from 'next-intl';
import { createContext, useContext, useEffect, useRef, useState, useTransition } from 'react';
import { isolate } from '@/core/text';

// `loses` is what the confirmation says will be gone. Only a full course has lessons.
export type Deletable = { id: string; title: string; loses: 'course' | 'answers' | 'syllabus' };

const AskContext = createContext<(course: Deletable) => void>(() => {});
export const useAskToDelete = () => useContext(AskContext);

// Wraps the whole page and not each card: a deleted card disappears, and someone still has to say so and hold the focus.
export const DeleteCourse = ({ remove, children }: { remove: (id: string, unfinished: boolean) => Promise<'deleted' | 'approved'>; children: React.ReactNode }) => {
  const t = useTranslations('home.delete');
  const [course, setCourse] = useState<Deletable | null>(null);
  const [problem, setProblem] = useState<'failed' | 'approved' | null>(null);
  const [deleted, setDeleted] = useState<Deletable | null>(null);
  const [pending, startTransition] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  // The button that opened the dialog is gone with its card. From here, Tab continues to the first card.
  const focusStatus = () => status.current?.focus({ preventScroll: true });
  useEffect(() => {
    if (!deleted) return;
    dialog.current?.close();
    focusStatus();
  }, [deleted]);

  const ask = (next: Deletable) => {
    if (pending) return;
    setCourse({ ...next }); // a new object, so asking about the same course again opens the dialog again
    setProblem(null);
    setDeleted(null);
  };
  useEffect(() => {
    if (!course) return;
    dialog.current?.showModal();
    keep.current?.focus(); // the safe choice, so a second Enter never deletes anything
  }, [course]);

  const explain = (reason: 'failed' | 'approved') => {
    if (reason === 'approved') keep.current?.focus(); // the delete button is about to disappear
    setProblem(reason);
    if (!dialog.current?.open) dialog.current?.showModal(); // some browsers let a second Escape close it while we wait
  };
  const confirm = () => {
    if (pending || !course) return;
    setProblem(null);
    startTransition(async () => {
      try {
        const result = await remove(course.id, course.loses !== 'course');
        if (result === 'approved') explain('approved');
        else setDeleted(course);
      } catch (error) {
        console.error('Could not delete the course:', error);
        explain('failed');
      }
    });
  };

  return (
    <AskContext value={ask}>
      <p ref={status} tabIndex={-1} className="sr-only">{deleted && t('done', { title: isolate(deleted.title) })}</p>
      {children}
      <dialog
        ref={dialog}
        closedby="any"
        aria-labelledby="delete-title"
        aria-describedby="delete-text"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClose={() => {
          // Normally the browser returns the focus to the menu button. It can't if that card was replaced.
          const focused = document.activeElement;
          if (focused === document.body || dialog.current?.contains(focused)) focusStatus();
        }}
        className="m-auto w-88 max-w-[calc(100vw-24px)] rounded-2xl border border-line bg-panel p-5 text-ink shadow-popover outline-none backdrop:bg-ink/25"
      >
        {course && (
          <>
            <h2 id="delete-title" className="font-heading text-lg leading-snug font-semibold wrap-anywhere">{t.rich('title', { title: () => <bdi>{course.title}</bdi> })}</h2>
            <p id="delete-text" className="mt-1 text-[15px] leading-relaxed text-muted">{t(`text.${course.loses}`)}</p>
            <p role="alert" className="mt-3 text-[15px] leading-relaxed text-accent-ink empty:hidden">{problem && t(`problems.${problem}`)}</p>
            {/* Not disabled while deleting, because a disabled button loses the keyboard focus. */}
            <div className="mt-5 flex flex-wrap gap-3">
              {problem !== 'approved' && (
                <button aria-disabled={pending} onClick={confirm} className="min-h-11 rounded-[10px] bg-accent px-5 text-[15px] font-bold text-on-accent aria-disabled:bg-soft-strong aria-disabled:text-muted">{t(pending ? 'deleting' : 'confirm')}</button>
              )}
              <button ref={keep} aria-disabled={pending} onClick={() => !pending && dialog.current?.close()} className="min-h-11 rounded-[10px] px-4 text-[15px] font-semibold hover:bg-soft aria-disabled:text-muted">{t(problem === 'approved' ? 'close' : 'cancel')}</button>
            </div>
          </>
        )}
      </dialog>
    </AskContext>
  );
};
