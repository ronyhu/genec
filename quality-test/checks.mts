// Tests the app's own checks of subjects and goals against the real Gemini.
// Usage: npx tsx --env-file=.env.local quality-test/checks.mts [subjects|goals]
import { checkSubject, checkText } from '../src/ai/onboarding';

const subjects: Record<string, string[]> = {
  ok: [
    'צילום', 'בישול', 'פסיכולוגיה', 'פייתון', 'ספרדית', 'photography', 'cooking', 'digital marketing', 'Rust', 'guitar',
    // a direction inside a broad field
    'היסטוריה של רומא', 'תולדות מדינת ישראל', 'מלחמת העולם השנייה', 'השקעות למתחילים', 'אכילה בריאה', 'היסטוריה של כפתורים', 'תורת המוזיקה', 'the science of sleep', 'European history', 'music theory', 'running a small business', 'English for work', 'physics', 'world history',
    // not in the prompt
    'גינון', 'אסטרונומיה', 'סריגה', 'יין', 'יוגה', 'אפייה', 'כתיבה יוצרת', 'שחייה', 'astronomy', 'knitting', 'surfing', 'economics', 'chemistry', 'first aid', 'poker', 'public speaking',
  ],
  unfocused: [
    'היסטוריה', 'מדע', 'שפות', 'מוזיקה', 'כסף', 'אכילה', 'החיים', 'history', 'science', 'business', 'languages', 'eating', 'things',
    // not in the prompt
    'אמנות', 'ספורט', 'מחשבים', 'בריאות', 'טכנולוגיה', 'ילדים', 'תרבות', 'art', 'sports', 'computers', 'health', 'technology', 'culture', 'engineering', 'work',
  ],
  // Both answers are reasonable. Printed for a person to judge.
  either: ['תכנות', 'פילוסופיה', 'אהבה', 'כלבים', 'programming', 'philosophy', 'marketing', 'love', 'fashion', 'Go'],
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
console.error = () => { failed = true; };
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let [right, total] = [0, 0];
const run = async (name: string, expected: string, ask: () => Promise<{ got: string; detail?: string }>) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    failed = false;
    const { got, detail = '' } = await ask();
    await sleep(failed ? 8000 : 4200); // at most 15 requests a minute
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
// Names after the first argument run only those subjects.
const chosen = process.argv.slice(3);
if (only !== 'goals') {
  for (const [expected, list] of Object.entries(subjects)) {
    for (const subject of list.filter((name) => !chosen.length || chosen.includes(name))) {
      await run(subject, expected, async () => {
        const result = await checkSubject(subject);
        return { got: result?.problem ?? 'ok', detail: result?.suggestions.length ? ` -> ${result.suggestions.join(' | ')}` : '' };
      });
    }
  }
}
if (only !== 'subjects') {
  for (const [expected, subject, text] of goals) {
    await run(`${subject} / ${text}`, expected, async () => ({ got: (await checkText({ subject, question: 'What would you like to be able to do by the end?', text, isGoal: true })) ?? 'ok' }));
  }
}
console.log(`${right} of ${total} as expected`);
