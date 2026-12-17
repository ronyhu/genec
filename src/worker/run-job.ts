import { GeminiBlocked, GeminiDailyLimit, UncheckedContent } from '@/ai/gemini';
import { checkSafety, checkWriting } from '@/ai/safety';
import { changeSyllabus, chosenOptions, syllabusTexts, writeSyllabus } from '@/ai/syllabus';
import { typedTexts } from '@/core/onboarding';
import { findChanges, typedTitles, type JobStage } from '@/core/syllabus';
import { failJob, finishJob, keepResult, loadJobCourse, setStage, tryLater, type Job } from '@/db/jobs';

// The request itself is wrong, for example because of a wrong key or model name. Waiting doesn't change that.
const isRefused = (error: unknown) => error instanceof UncheckedContent || error instanceof Error && [400, 401, 403, 404].includes(Number(error.cause));

// Each step first checks that the job is still wanted. Changing an answer or deleting the course cancels it.
export const runJob = async (job: Job) => {
  let stage: JobStage = 'checking'; // where this try is
  try {
    const course = await loadJobCourse(job.courseId);
    if (!course) return;
    const { draft, syllabus: before, version } = course;
    if (job.kind === 'change' && !before) return await failJob(job, 'unavailable', stage);

    // Checked again, with everything the learner wrote or chose. Older courses were started before this check existed.
    const { goal, details } = typedTexts(draft);
    const texts = [...details, ...(job.kind === 'change' ? [...typedTitles(before!), job.request] : [])];
    const safety = await checkSafety({ subject: draft.subject, goal, details: texts, chosen: chosenOptions(draft) });
    if (safety === 'unavailable') return await tryLater(job, stage);
    if (typeof safety === 'string') return await failJob(job, safety, stage);

    // What an earlier try wrote is used again, if the syllabus is still the one it was written for.
    let written = job.result?.version === version ? job.result : null;
    if (!written) {
      const passed = [safety];
      if (job.kind === 'change') {
        // The syllabus goes into the prompt as well.
        const current = await checkWriting({ subject: draft.subject, goal }, syllabusTexts(before!));
        if (!current) return await failJob(job, 'not_allowed', stage);
        passed.push(current);
      }
      stage = 'writing';
      if (!(await setStage(job, stage))) return;
      const result = job.kind === 'change' ? await changeSyllabus(draft, before!, job.request, passed, job.quick) : { syllabus: await writeSyllabus(draft, passed, job.quick), summary: '' };
      written = { ...result, version };
    }
    if ((await keepResult(job, written)).length === 0) return;
    stage = 'reviewing';
    const { syllabus, summary } = written;
    if (!(await checkWriting({ subject: draft.subject, goal }, syllabusTexts(syllabus, summary)))) return await failJob(job, 'not_allowed', stage);
    await finishJob(job, syllabus, job.kind === 'change' ? { summary, ids: findChanges(before!, syllabus) } : null);
  } catch (error) {
    console.error(`Job ${job.id}, try ${job.tries}:`, error);
    if (error instanceof GeminiDailyLimit) await failJob(job, 'daily_limit', stage);
    else if (error instanceof GeminiBlocked) await failJob(job, 'not_allowed', stage);
    else if (isRefused(error)) await failJob(job, 'unavailable', stage);
    else await tryLater(job, stage);
  }
};
