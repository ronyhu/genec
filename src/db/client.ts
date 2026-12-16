import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

export const connect = (url = process.env.DATABASE_URL) => {
  if (!url) throw new Error('DATABASE_URL is missing. Copy it from .env.example to .env.local.');
  return drizzle({ client: new Pool({ connectionString: url }) });
};
export type Database = ReturnType<typeof connect>;

// Next.js reloads this file whenever code changes. Keeping the connection on globalThis avoids opening a new one each time.
const store = globalThis as { database?: Database };
export const getDatabase = () => (store.database ??= connect());
