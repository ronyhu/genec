import { defineConfig } from '@playwright/test';
import { TEST_DATABASE_URL } from './tests/database';

// Tests the production build, on its own port and database, so `npm run dev` can keep running.
const url = 'http://localhost:3100';

export default defineConfig({
  testDir: './tests',
  use: { baseURL: url, channel: 'chrome' },
  // The empty home is tested first. Then the sample courses are added for the other tests.
  projects: [
    { name: 'empty', testMatch: 'preferences.spec.ts' },
    { name: 'seed', testMatch: 'seed.setup.ts', dependencies: ['empty'] },
    { name: 'courses', testIgnore: ['preferences.spec.ts', 'seed.setup.ts', 'progress.spec.ts'], dependencies: ['seed'] },
    { name: 'progress', testMatch: 'progress.spec.ts', dependencies: ['courses'] }, // last, because it changes the courses
  ],
  webServer: {
    command: 'docker compose up --detach --wait && tsx tests/prepare.mts && next build && next start --port 3100',
    url,
    env: { DATABASE_URL: TEST_DATABASE_URL },
    timeout: 120_000,
  },
});
