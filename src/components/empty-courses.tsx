import { getTranslations } from 'next-intl/server';

// Outlines of course cards show what will fill this space.
export const EmptyCourses = async () => {
  const t = await getTranslations('home');
  return (
    <section className="flex flex-1 flex-col gap-4 px-4 pt-6 sm:px-6 lg:px-8">
      <div aria-hidden="true" className="grid max-h-72 min-h-32 flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <CardOutline />
        <CardOutline className="hidden sm:flex" />
        <CardOutline className="hidden lg:flex" />
      </div>
      <div className="text-center">
        <p className="text-[17px] font-semibold">{t('empty')}</p>
        <p className="text-[15px] text-muted">{t('emptyHint')}</p>
      </div>
    </section>
  );
};

const CardOutline = ({ className = 'flex' }: { className?: string }) => {
  return (
    <div className={`min-h-0 flex-col gap-3 overflow-hidden rounded-[14px] border border-line bg-panel/60 p-5 ${className}`}>
      <svg viewBox="0 0 320 44" preserveAspectRatio="none" className="min-h-0 w-full flex-1 fill-none stroke-route-main/70 rtl:-scale-x-100">
        <path d="M0 30C60 30 80 10 140 10S230 36 320 18" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="h-2.5 w-3/5 shrink-0 rounded-full bg-soft" />
      <div className="h-2 w-2/5 shrink-0 rounded-full bg-soft" />
      <div className="mt-1 h-8 shrink-0 rounded-lg bg-soft" />
    </div>
  );
};
