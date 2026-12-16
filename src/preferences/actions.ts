'use server';

import { eq } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { getDatabase } from '@/db/client';
import { getCurrentUser } from '@/db/current-user';
import { users } from '@/db/schema';
import { isLocale, isTheme, type Theme } from '.';
import type { Locale } from '@/i18n/locales';

// Server Actions: functions that run on the server when a form is submitted.
// refresh() makes Next.js render the current page again with the new value.
const save = async (change: { locale: Locale } | { theme: Theme }) => {
  const user = await getCurrentUser();
  await getDatabase().update(users).set(change).where(eq(users.id, user.id));
  refresh();
};

export const setLocale = async (locale: string) => {
  if (isLocale(locale)) await save({ locale });
};

export const setTheme = async (theme: string) => {
  if (isTheme(theme)) await save({ theme });
};
