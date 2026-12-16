import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Next.js reads .env.local by itself, but Drizzle's command line doesn't.
if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL! },
});
