import { GeminiBlocked, GeminiDailyLimit } from '@/ai/gemini';
import { checkSafety, isWritingAllowed } from '@/ai/safety';
import { changeSyllabus, outlineText, writeSyllabus } from '@/ai/syllabus';
import { typedTexts } from '@/core/onboarding';
import { findChanges, typedTitles } from '@/core/syllabus';
import { failJob, finishJob, loadJobCourse, setStage, tryLater, type Job } from '@/db/jobs';

// Each step first checks that the job is still wanted. Changing an answer or deleting the course cancels it.
export const runJob = async (job: Job) => {
  try {
    const course = await loadJobCourse(job.courseId);
    if (!course) return;
    const { draft, syllabus: before } = course;
    if (job.kind === 'change' && !before) return await failJob(job, 'unavailable');

    // Checked again, with everything the learner wrote. Older courses were started before this check existed.
    const { goal, details } = typedTexts(draft);
    const texts = [...details, ...(job.kind === 'change' ? [...typedTitles(before!), job.request] : [])];
    const safety = await checkSafety({ subject: draft.subject, goal, details: texts });
    if (safety === 'unavailable') return await tryLater(job);
    if (safety !== 'allowed') return await failJob(job, safety);

    if (!(await setStage(job, 'writing'))) return;
    const { syllabus, summary } = job.kind === 'change' ? await changeSyllabus(draft, before!, job.request, job.quick) : { syllabus: await writeSyllabus(draft, job.quick), summary: '' };

    if (!(await setStage(job, 'reviewing'))) return;
    if (!(await isWritingAllowed(draft.subject, outlineText(syllabus)))) return await failJob(job, 'not_allowed');
    await finishJob(job, syllabus, job.kind === 'change' ? { summary, ids: findChanges(before!, syllabus) } : null);
  } catch (error) {
    console.error(`Job ${job.id}, try ${job.tries}:`, error);
    if (error instanceof GeminiDailyLimit) await failJob(job, 'daily_limit');
    else if (error instanceof GeminiBlocked) await failJob(job, 'not_allowed');
    else await tryLater(job);
  }
};
