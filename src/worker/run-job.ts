import { GeminiBlocked, GeminiDailyLimit } from '@/ai/gemini';
import { checkSafety, isWritingAllowed } from '@/ai/safety';
import { changeSyllabus, outlineText, writeSyllabus } from '@/ai/syllabus';
import { typedTexts } from '@/core/onboarding';
import { findChanges, typedTitles } from '@/core/syllabus';
import { failJob, finishJob, keepResult, loadJobCourse, setStage, tryLater, type Job } from '@/db/jobs';

// Gemini refuses the request itself, for example because of a wrong key or model name. Waiting doesn't change that.
const isRefused = (error: unknown) => error instanceof Error && [400, 401, 403, 404].includes(Number(error.cause));

// Each step first checks that the job is still wanted. Changing an answer or deleting the course cancels it.
export const runJob = async (job: Job) => {
  try {
    const course = await loadJobCourse(job.courseId);
    if (!course) return;
    const { draft, syllabus: before, version } = course;
    if (job.kind === 'change' && !before) return await failJob(job, 'unavailable');

    // Checked again, with everything the learner wrote. Older courses were started before this check existed.
    const { goal, details } = typedTexts(draft);
    const texts = [...details, ...(job.kind === 'change' ? [...typedTitles(before!), job.request] : [])];
    const safety = await checkSafety({ subject: draft.subject, goal, details: texts });
    if (safety === 'unavailable') return await tryLater(job);
    if (safety !== 'allowed') return await failJob(job, safety);

    // What an earlier try wrote is used again, if the syllabus is still the one it was written for.
    let written = job.result?.version === version ? job.result : null;
    if (!written) {
      if (!(await setStage(job, 'writing'))) return;
      const result = job.kind === 'change' ? await changeSyllabus(draft, before!, job.request, job.quick) : { syllabus: await writeSyllabus(draft, job.quick), summary: '' };
      written = { ...result, version };
    }
    if ((await keepResult(job, written)).length === 0) return;
    const { syllabus, summary } = written;
    if (!(await isWritingAllowed({ subject: draft.subject, goal }, `${outlineText(syllabus)}\n${summary}`))) return await failJob(job, 'not_allowed');
    await finishJob(job, syllabus, job.kind === 'change' ? { summary, ids: findChanges(before!, syllabus) } : null);
  } catch (error) {
    console.error(`Job ${job.id}, try ${job.tries}:`, error);
    if (error instanceof GeminiDailyLimit) await failJob(job, 'daily_limit');
    else if (error instanceof GeminiBlocked) await failJob(job, 'not_allowed');
    else if (isRefused(error)) await failJob(job, 'unavailable');
    else await tryLater(job);
  }
};
