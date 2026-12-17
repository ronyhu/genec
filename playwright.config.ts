import { defineConfig } from '@playwright/test';
import { FAKE_GEMINI_PORT, TEST_DATABASE_URL } from './tests/database';

// Tests the production build, on its own port and database, so `npm run dev` can keep running.
const url = 'http://localhost:3100';

export default defineConfig({
  testDir: './tests',
  use: { baseURL: url, channel: 'chrome' },
  // The empty home is tested first. Then the sample courses are added for the other tests.
  projects: [
    { name: 'empty', testMatch: 'preferences.spec.ts' },
    { name: 'seed', testMatch: 'seed.setup.ts', dependencies: ['empty'] },
    { name: 'courses', testIgnore: ['preferences.spec.ts', 'seed.setup.ts', 'progress.spec.ts', 'onboarding.spec.ts', 'syllabus.spec.ts', 'delete.spec.ts'], dependencies: ['seed'] },
    { name: 'progress', testMatch: 'progress.spec.ts', dependencies: ['courses'] }, // last, because it changes the courses
    { name: 'onboarding', testMatch: 'onboarding.spec.ts', dependencies: ['progress'] }, // adds courses
    { name: 'syllabus', testMatch: 'syllabus.spec.ts', dependencies: ['onboarding'] },
    { name: 'delete', testMatch: 'delete.spec.ts', dependencies: ['syllabus'] }, // alone and last, because it hides the other courses for a moment
  ],
  webServer: [{ command: 'tsx tests/fake-gemini.mts', url: `http://localhost:${FAKE_GEMINI_PORT}` }, {
    command: 'docker compose up --detach --wait && tsx tests/prepare.mts && next build && concurrently --kill-others "next start --port 3100" "tsx src/worker/index.mts"',
    url,
    env: { DATABASE_URL: TEST_DATABASE_URL, GEMINI_URL: `http://localhost:${FAKE_GEMINI_PORT}`, GEMINI_API_KEY: 'test', RETRY_SECONDS: '1' },
    timeout: 120_000,
  }],
});
