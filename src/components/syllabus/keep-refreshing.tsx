'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Asks the server for the page again every few seconds, so it shows what the worker did.
// The page stays usable meanwhile, and what someone is typing isn't lost.
export const KeepRefreshing = ({ every }: { every: number }) => {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), every);
    return () => clearInterval(timer);
  }, [router, every]);
  return null;
};
