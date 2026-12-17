'use client';

import { ErrorPanel } from './error-panel';
import { Logo } from './logo';

// A whole window, for errors that leave no side menu to show beside them.
export const ErrorScreen = ({ retry }: { retry: () => void }) => (
  <main className="flex min-h-dvh flex-col gap-2 p-2 lg:p-3">
    <Logo className="mx-4 my-2 h-6.5 w-auto self-start" />
    <div className="flex flex-1"><ErrorPanel retry={retry} /></div>
  </main>
);
