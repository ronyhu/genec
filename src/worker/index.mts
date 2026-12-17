// The background worker: a separate program that does work too slow for a page. `npm run dev` starts it with the app.
// The app adds a row to generation_jobs. The worker takes it, asks Gemini and saves the result.
import { recoverJobs, releaseJob, takeJob, type Job } from '../db/jobs';
import { runJob } from './run-job';

const ABANDONED = 10 * 60_000; // longer than any stage can take
const RETRY_SECONDS = Number(process.env.RETRY_SECONDS ?? 30);
let current: Job | null = null;

const stop = async () => {
  if (current) await releaseJob(current).catch(() => {}); // if this fails, recoverJobs finds it later
  process.exit(0);
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);

console.log('Worker ready.');
let lastRecovery = 0;
while (true) {
  try {
    if (Date.now() - lastRecovery > 60_000) {
      await recoverJobs(new Date(Date.now() - ABANDONED));
      lastRecovery = Date.now();
    }
    current = await takeJob(RETRY_SECONDS);
    if (current) {
      await runJob(current);
      current = null;
      continue; // there may be more
    }
  } catch (error) {
    console.error('The worker could not finish a step:', error instanceof Error ? error.message : error);
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
