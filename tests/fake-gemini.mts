// Stands in for Gemini during the browser tests: fast, free and always the same.
import { createServer } from 'node:http';
import { FAKE_GEMINI_PORT } from './database';

const option = (label: string) => ({ label, description: `הסבר על ${label}` });
const question = (topic: string, text: string, labels: string[]) => ({ topic, question: text, hint: 'רמז', options: labels.map(option) });

const reply = (prompt: string) => {
  const typed = (tag: string) => prompt.match(new RegExp(`<${tag}>(.*)</${tag}>`))?.[1] ?? '';
  if (prompt.includes('Verdicts:')) {
    const answer = typed('answer');
    return { verdict: answer.includes('חתולים') ? 'off_topic' : answer.includes('בלבול') ? 'unclear' : 'relevant' };
  }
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
  const data = reply(JSON.parse(body).contents[0].parts[0].text);
  await new Promise((resolve) => setTimeout(resolve, data && 'questions' in data ? 1500 : 50));
  response.statusCode = data ? 200 : 429;
  response.end(JSON.stringify(data ? { candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] } : {}));
}).listen(FAKE_GEMINI_PORT);
