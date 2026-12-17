'use client';

import { useTransition } from 'react';

export const BuildSyllabus = ({ label, secondary, build }: { label: string; secondary: boolean; build: () => Promise<void> }) => {
  const [pending, startTransition] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => startTransition(build)}
      className={`min-h-11 rounded-[10px] px-6 text-[15px] font-bold disabled:bg-soft-strong disabled:text-muted ${secondary ? 'border border-line-strong bg-panel' : 'bg-accent text-on-accent'}`}
    >
      {label}
    </button>
  );
};
