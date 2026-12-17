import { getFormatter, getTranslations } from 'next-intl/server';
import { nextReset } from '@/core/syllabus';

// When the daily limit ends, such as "tomorrow at 10:00". Only the hour could be read as today's.
export const getResetTime = async () => {
  const [t, format] = await Promise.all([getTranslations('syllabus'), getFormatter()]);
  const now = new Date();
  const reset = nextReset(now);
  const day = (date: Date) => format.dateTime(date, { dateStyle: 'short' });
  return t('reset', { day: day(now) === day(reset) ? 'today' : 'tomorrow', time: format.dateTime(reset, { hour: '2-digit', minute: '2-digit' }) });
};
