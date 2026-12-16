'use client';

import { useEffect } from 'react';

// Remembers that the lesson was opened. It runs in the browser, so it only counts real visits.
export const StartLesson = ({ start }: { start: () => Promise<void> }) => {
  useEffect(() => {
    start().catch(() => {}); // not worth interrupting the lesson for
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);
  return null;
};
