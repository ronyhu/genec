'use client';

import { unstable_rethrow } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { startTransition, useActionState, useOptimistic } from 'react';
import { FEEDBACK, type Feedback } from '@/core/feedback';

// Optional, and shown only after a lesson is finished. Choosing the selected option again clears it.
export const LessonFeedback = ({ feedback, save }: { feedback: Feedback | null; save: (feedback: Feedback | null) => Promise<boolean> }) => {
  const t = useTranslations('lesson');
  // React runs these one after the other, so after quick clicks the last choice is also the last one saved.
  const [failed, send, saving] = useActionState(async (_: boolean, choice: Feedback | null) => {
    try {
      return !(await save(choice));
    } catch (error) {
      unstable_rethrow(error); // a redirect or "not found" arrives here too, and isn't a failure
      return true;
    }
  }, false);
  // Shows a choice right away. When saving ends, React goes back to what the server sent last:
  // the new choice, the earlier one if saving failed, or a newer one from another tab.
  const [shown, show] = useOptimistic(feedback);

  const choose = (option: Feedback) => startTransition(() => {
    const choice = option === shown ? null : option;
    show(choice);
    send(choice);
  });

  return (
    <div role="group" aria-labelledby="feedback-question" className="flex flex-col gap-2.5">
      <p id="feedback-question" className="text-[15px] text-muted"><bdi>{t('feedback.question')}</bdi></p>
      <div className="flex flex-wrap gap-2">
        {FEEDBACK.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === shown}
            onClick={() => choose(option)}
            className="min-h-11 rounded-full border border-line-strong bg-panel px-4 text-[15px] hover:border-ink aria-pressed:border-ink aria-pressed:bg-soft-strong lg:min-h-9"
          >
            <bdi>{t(`feedback.${option}`)}</bdi>
          </button>
        ))}
      </div>
      {/* Hidden while saving, so a screen reader announces a second failure too. */}
      {failed && !saving && <p role="alert" className="text-sm text-muted"><bdi>{t('changeNotSaved')}</bdi></p>}
    </div>
  );
};
