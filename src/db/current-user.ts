import { eq } from 'drizzle-orm';
import { connection } from 'next/server';
import { cache } from 'react';
import { getDatabase } from './client';
import { LOCAL_USER_ID } from './local-user';
import { users } from './schema';

// There's no login yet, so everyone is the same local user. With a login, only this function changes.
// connection() tells Next.js to wait for a real visit instead of preparing the page while building the app.
// cache() means one query per visit, however many components ask.
export const getCurrentUser = cache(async () => {
  await connection();
  const db = getDatabase();
  const find = () => db.select().from(users).where(eq(users.id, LOCAL_USER_ID));
  const [user] = await find();
  if (user) return user;
  await db.insert(users).values({ id: LOCAL_USER_ID }).onConflictDoNothing();
  return (await find())[0];
});
