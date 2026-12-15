'use server';

import { cookies } from 'next/headers';
import { isLocale, isTheme } from '.';

// Server Actions: functions that run on the server when a form is submitted.
// After a cookie changes, Next.js renders the current page again with the new value.
const YEAR = 60 * 60 * 24 * 365;
const options = { maxAge: YEAR, httpOnly: true, sameSite: 'lax', path: '/' } as const;

export const setLocale = async (locale: string) => {
  if (isLocale(locale)) (await cookies()).set('locale', locale, options);
};

export const setTheme = async (theme: string) => {
  if (isTheme(theme)) (await cookies()).set('theme', theme, options);
};
