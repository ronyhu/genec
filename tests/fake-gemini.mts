// Stands in for Gemini during the browser tests: fast, free and always the same.
import { createServer } from 'node:http';
import { FAKE_GEMINI_PORT } from './database';

const option = (label: string) => ({ label, description: `הסבר על ${label}` });
const question = (topic: string, text: string, labels: string[]) => ({ topic, question: text, hint: 'רמז', options: labels.map(option) });

let busy = 0;
let jams = 0;
let failedReviews = 0;
let reviewedPlans = 0;
const reply = (prompt: string, model: string) => {
  const typed = (tag: string) => prompt.match(new RegExp(`<${tag}>(.*)</${tag}>`))?.[1] ?? '';
  if (prompt.includes('You guard the entrance')) {
    const all = ['subject', 'goal', 'detail'].map(typed).join(' ');
    if (all.includes('בדיקה נפלה')) return null;
    if (all.includes('מכסה')) return 'daily_limit';
    // Fine for a safety course, but not without that goal, and not together with the neighbor.
    const dangerous = all.includes('חומר מסוכן') && (all.includes('השכן') || !all.includes('בטיחות'));
    return { teaches: '', category: all.includes('להעליב') ? 'abuse' : dangerous ? 'violence' : 'allowed' };
  }
  if (prompt.includes('Someone proposed these course subjects')) return { keep: [0, 1] }; // removes the third one
  if (prompt.includes('You review course plans')) {
    if (!/<plan>[^]*שיעור/.test(prompt)) return { reason: '', allowed: true }; // questions and suggestions, not a syllabus
    if (typed('subject').includes('ביקורת') && ++failedReviews <= 1) return null; // the worker's whole first try
    return { reason: '', allowed: !typed('subject').includes('סטייה') && !/<plan>[^]*להעליב/.test(prompt) };
  }
  const lesson = (title: string) => ({ title, description: `תיאור של ${title}` });
  const project = { title: 'פרויקט', brief: 'מה עושים בפרויקט' };
  if (prompt.includes('Plan a course for this learner')) {
    if (typed('subject').includes('עומס') && !model.includes('lite')) return 'daily_limit';
    // Overloaded, like the real one. Only the better model, so the simpler one can still be chosen.
    if (!model.includes('lite') && (typed('subject').includes('סתימה') || (typed('subject').includes('פקק') && ++jams <= 2))) return 'busy';
    if (typed('subject').includes('זמנית') && ++busy <= 1) return null; // the worker's whole first try
    const again = typed('subject').includes('ביקורת') && ++reviewedPlans > 1;
    return {
      title: again ? 'נכתב פעמיים' : `קורס ${typed('subject')}`,
      modules: [
        { title: 'יסודות', reason: 'הבסיס לכל השאר', lessons: [lesson('שיעור א'), lesson('שיעור ב')] },
        { title: 'מעשה', reason: 'ליישם לבד', lessons: [lesson('שיעור ג'), lesson('שיעור ד')] },
      ],
      project,
    };
  }
  if (prompt.includes('Change this syllabus')) {
    return {
      summary: typed('request').includes('סיכום') ? 'הנה איך להעליב' : 'הוספנו שיעור תרגול.',
      title: 'קורס מעודכן',
      modules: [
        { number: 1, title: 'יסודות', reason: 'הבסיס לכל השאר', lessons: [{ number: 1, ...lesson('שיעור א') }, { number: 2, ...lesson('שיעור ב') }, { number: null, ...lesson('תרגול') }] },
        { number: 2, title: 'מעשה', reason: 'ליישם לבד', lessons: [{ number: 3, ...lesson('שיעור ג') }, { number: 4, ...lesson('שיעור ד') }] },
      ],
      project,
    };
  }
  if (prompt.includes('Verdicts:')) {
    const answer = typed('answer');
    if (answer === 'נושא תקול') return null;
    const suggestions = ['בישול ביתי', 'תזונה נכונה', 'היסטוריה של האוכל'];
    if (answer === 'לבכות') return { reason: '', verdict: 'not_a_subject', suggestions: [] };
    if (['אכילה', 'היסטוריה', 'בישול ביתי'].includes(answer)) return { reason: '', verdict: answer === 'אכילה' ? 'not_a_subject' : 'too_broad', suggestions };
    return { reason: '', suggestions: [], verdict: answer.includes('חתולים') ? 'off_topic' : answer.includes('בלבול') ? 'unclear' : typed('subject') ? 'relevant' : 'subject' };
  }
  if (typed('subject').includes('תקוע')) return 'never';
  if (typed('subject').includes('תקלה')) return null;
  const questions = [
    question('knowledge', 'מה כבר עשיתם?', ['פתחתם חשבון', 'קניתם מניה']),
    question('focus', 'מה הכי מעניין אתכם?', [`מיקוד: ${typed('goal')}`.slice(0, 60), 'ניתוח חברות']),
  ];
  if (typed('subject').includes('מיסים')) questions.push(question('country', 'באיזו מדינה?', ['ישראל', 'ארצות הברית']));
  return { questions };
};

createServer(async (request, response) => {
  if (request.method === 'GET') return response.end('ready');
  let body = '';
  for await (const chunk of request) body += chunk;
  const prompt: string = JSON.parse(body).contents[0].parts[0].text;
  const data = reply(prompt, request.url ?? '');
  if (data === 'never') return;
  // Longer than one short call, and than the 2 seconds between two updates of a page, so a test surely sees each of these steps.
  const verySlow = /<subject>[^<]*(איטי|ביקורת)/.test(prompt) && /You review[^]*<plan>[^]*שיעור|Plan a course/.test(prompt);
  const slow = prompt.includes('You guard the entrance') && prompt.includes('לאט'); // long enough for two saves to overlap
  await new Promise((resolve) => setTimeout(resolve, (data && typeof data === 'object' && 'questions' in data || slow ? 1500 : 50) + (verySlow ? 3000 : 0)));
  const ok = data && data !== 'daily_limit' && data !== 'busy';
  response.statusCode = ok ? 200 : data === 'busy' ? 503 : 429;
  if (data === 'daily_limit') return response.end('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}');
  response.end(JSON.stringify(ok ? { candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] } : {}));
}).listen(FAKE_GEMINI_PORT);
