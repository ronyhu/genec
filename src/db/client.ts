import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

export const connect = (url = process.env.DATABASE_URL) => {
  if (!url) throw new Error('DATABASE_URL is missing. Copy it from .env.example to .env.local.');
  const pool = new Pool({ connectionString: url });
  // Without this, a database restart stops the whole program. The pool opens new connections by itself.
  pool.on('error', (error) => console.error('Lost a database connection:', error.message));
  return drizzle({ client: pool });
};
export type Database = ReturnType<typeof connect>;

// Next.js reloads this file whenever code changes. Keeping the connection on globalThis avoids opening a new one each time.
const store = globalThis as { database?: Database };
export const getDatabase = () => (store.database ??= connect());
