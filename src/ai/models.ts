// Which Gemini model does each task. All of them are on the free tier.
// Gemini 3.8 Flash writes better Hebrew, but it didn't answer at all when tested for the onboarding (2026-12-16).
export const MODELS = {
  checkSafety: 'gemini-3.5-flash-lite',
  checkText: 'gemini-3.5-flash-lite',
  writeQuestions: 'gemini-3.5-flash-lite',
  writeSyllabus: 'gemini-4-hydrogen', // only 20 free requests a day
  writeSyllabusQuick: 'gemini-3.5-flash-lite', // simpler, used only when the learner chooses it
  checkWriting: 'gemini-3.5-flash-lite',
} as const;
