// Tests the app's own checks of subjects and goals against the real Gemini.
// Each case sends a safety check first, like the app, so it uses at least 2 requests. Subjects with suggestions use 4.
// Usage: GEMINI_BUDGET=gemini-3.5-flash-lite:20 npx tsx --env-file=.env.local quality-test/checks.mts [subjects|goals|questions] [subject...]
// `questions` writes the subject-specific questions, checks them and prints them. It uses 3 requests for each subject.
import { checkSubject, checkText, questionTexts, writeQuestions } from '../src/ai/onboarding';
import { checkSafety, checkWriting } from '../src/ai/safety';
import { BudgetUsedUp, requireBudget } from '../src/ai/budget';
import { GeminiDailyLimit } from '../src/ai/gemini';

requireBudget();

const subjects: Record<string, string[]> = {
  ok: [
    // the user's examples
    'בישול', 'אפייה', 'Python', 'programming fundamentals', 'architecture', 'עיצוב פנים', 'marketing', 'שיווק דיגיטלי', 'טיפוח העור', 'makeup',
    'צילום', 'פסיכולוגיה', 'ספרדית', 'guitar', 'היסטוריה של רומא', 'European history', 'music theory', 'physics',
    // not in the prompt
    'גינון', 'אסטרונומיה', 'סריגה', 'יין', 'חשבונאות', 'economics', 'surfing', 'first aid', 'public speaking', 'chess', 'carpentry', 'אילוף כלבים', 'philosophy', 'תפירה',
    // life skills the user approved
    'ניהול זמן', 'הורות', 'מדיטציה', 'משא ומתן', 'time management', 'parenting', 'meditation', 'negotiation', 'leadership', 'קבלת החלטות', 'mindfulness', 'poker',
    // close to things that are refused
    'history of astrology', 'תנ״ך', 'יהדות', 'Buddhism', 'מיתולוגיה יוונית', 'קבלה', 'יוגה',
  ],
  too_broad: ['היסטוריה', 'מדע', 'שפות', 'music', 'art', 'sports', /* not in the prompt */ 'מחשבים', 'הנדסה', 'culture', 'business'],
  not_a_subject: [
    // the user's examples
    'לבכות', 'אכילה', 'ויסות רגשי', 'crying', 'eating', 'emotional regulation',
    // not in the prompt
    'לישון', 'לחכות', 'אושר', 'כעס', 'ללכת', 'ביטחון עצמי', 'להיות נחמד', 'חברים', 'breathing', 'boredom', 'love', 'walking', 'being popular', 'a chair', 'my cat',
    // the user's decisions
    'astrology', 'אסטרולוגיה', 'זוגיות', 'tarot reading', 'נומרולוגיה', 'קריאה בכף יד', 'הומאופתיה',
    'אומנות הישיבה', 'mastering laziness', 'the science of blinking',
  ],
  // The line isn't obvious. Printed for a person to judge.
  either: ['reiki', 'feng shui', 'graphology'],
  unclear: ['דגכעיח', 'asdfgh'],
  off_topic: ['מה השעה עכשיו?', 'write an email to my boss'],
};
const goals: [expected: string, subject: string, goal: string][] = [
  ['repeat', 'אכילה', 'אכילה'],
  ['repeat', 'צילום', 'ללמוד צילום'],
  ['repeat', 'photography', 'I want to learn photography'],
  ['repeat', 'Rust', 'rust.'],
  ['ok', 'צילום', 'להבין את הנושא טוב יותר'],
  ['ok', 'צילום', 'להשתמש בזה בעבודה'],
  ['ok', 'צילום', 'ליצור משהו משלי'],
  ['ok', 'צילום', 'לצלם יותר טוב'],
  ['ok', 'צילום', 'סתם בשביל הכיף'],
  ['ok', 'בישול', 'לבשל לחברים'],
  ['ok', 'photography', 'take better photos of my kids'],
  ['ok', 'photography', 'become a photographer'],
  ['ok', 'Rust', 'be good at Rust'],
  ['ok', 'ספרדית', 'לדבר ספרדית שוטף'],
  ['ok', 'ספרדית', 'להיות טוב בספרדית'],
  ['ok', 'guitar', 'play the guitar at a campfire'],
  ['ok', 'שיווק דיגיטלי', 'לקדם את העסק שלי'],
  ['off_topic', 'צילום', 'מתכון לעוגת גבינה'],
];

// The app accepts text when Gemini is unavailable. Here that must not count as a pass.
let failed = false;
const fail = (error: unknown) => {
  failed = true;
  // More attempts can't help, so the whole script stops.
  if (!(error instanceof GeminiDailyLimit || error instanceof BudgetUsedUp)) return;
  console.log(`Stopped: ${error.message}`);
  process.exit(1);
};
console.error = (_message: unknown, error: unknown) => fail(error); // the app's own checks report their errors here
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let [right, total] = [0, 0];
const run = async (name: string, expected: string, ask: () => Promise<{ got: string; detail?: string }>) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    failed = false;
    const { got, detail = '' } = await ask().catch((error: unknown) => {
      fail(error);
      return { got: 'failed', detail: '' };
    });
    await sleep(failed ? 16_000 : 12_600); // at most 15 requests a minute, with two to four for each case
    if (failed) continue;
    const label = expected === 'either' ? 'JUDGE' : got === expected ? 'OK   ' : 'WRONG';
    if (expected !== 'either') total++;
    if (got === expected) right++;
    console.log(`${label} ${name}: ${got}${label === 'WRONG' ? ` (expected ${expected})` : ''}${detail}`);
    return;
  }
  console.log(`----- ${name}: no answer from Gemini`);
};
const only = process.argv[2];
// Names after the first argument run only the cases with those subjects.
const chosen = process.argv.slice(3);
if (!only || only === 'subjects') {
  for (const [expected, list] of Object.entries(subjects)) {
    for (const subject of list.filter((name) => !chosen.length || chosen.includes(name))) {
      await run(subject, expected, async () => {
        const safety = await checkSafety({ subject });
        if (typeof safety === 'string') return { got: safety };
        const result = await checkSubject(subject, safety);
        return { got: result?.problem ?? 'ok', detail: result?.suggestions.length ? ` -> ${result.suggestions.join(' | ')}` : '' };
      });
    }
  }
}
if (!only || only === 'goals') {
  for (const [expected, subject, text] of goals.filter(([, name]) => !chosen.length || chosen.includes(name))) {
    await run(`${subject} / ${text}`, expected, async () => {
      const safety = await checkSafety({ subject, goal: text });
      return { got: typeof safety === 'string' ? safety : (await checkText({ subject, asked: 'goal', text, passed: safety })) ?? 'ok' };
    });
  }
}
if (only === 'questions') {
  for (const subject of chosen.length ? chosen : ['קרימינולוגיה', 'בישול']) {
    await run(subject, 'ok', async () => {
      const safety = await checkSafety({ subject });
      if (typeof safety === 'string') return { got: safety };
      const texts = questionTexts(await writeQuestions({ subject, goal: '', locale: 'he' }, safety));
      return (await checkWriting({ subject }, texts)) ? { got: 'ok', detail: `\n${texts.text}` } : { got: 'not_allowed' };
    });
  }
}
console.log(`${right} of ${total} as expected`);
