// Stands in for Gemini during the browser tests: fast, free and always the same.
import { createServer } from 'node:http';
import { FAKE_GEMINI_PORT } from './database';

const option = (label: string) => ({ label, description: `הסבר על ${label}` });
const question = (topic: string, text: string, labels: string[]) => ({ topic, question: text, hint: 'רמז', options: labels.map(option) });

const reply = (prompt: string) => {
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
  const data = reply(prompt);
  if (data === 'never') return;
  const slow = prompt.includes('You guard the entrance') && prompt.includes('לאט'); // long enough for two saves to overlap
  await new Promise((resolve) => setTimeout(resolve, data && typeof data === 'object' && 'questions' in data || slow ? 1500 : 50));
  const ok = data && data !== 'daily_limit';
  response.statusCode = ok ? 200 : 429;
  if (data === 'daily_limit') return response.end('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}');
  response.end(JSON.stringify(ok ? { candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] } : {}));
}).listen(FAKE_GEMINI_PORT);
