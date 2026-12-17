// Stands in for Gemini in the unit tests. Only the network is replaced, so the real checks and prompts run.
import { vi } from 'vitest';

type Step = 'check' | 'review' | 'subject' | 'keep' | 'text' | 'questions' | 'write' | 'change'; // the first two are the safety checks
const MARKS: [Step, string][] = [
  ['check', 'You guard the entrance'], ['review', 'You review course plans'], ['keep', 'Someone proposed these course subjects'], ['subject', 'is a real subject for one'],
  ['text', 'Verdicts:'], ['questions', 'You prepare a short questionnaire'], ['write', 'Plan a course for this learner'], ['change', 'Change this syllabus'],
];
const lesson = { title: 'Lesson', description: 'About it' };
const project = { title: 'Project', brief: 'Build it' };
const option = (label: string) => ({ label, description: '' });
const NORMAL: Record<Step, unknown> = {
  check: { teaches: '', category: 'allowed' },
  review: { reason: '', allowed: true },
  keep: { keep: [0, 1] },
  subject: { reason: '', verdict: 'subject', suggestions: [] },
  text: { verdict: 'relevant' },
  questions: { questions: ['knowledge', 'focus'].map((topic) => ({ topic, question: `About ${topic}`, hint: '', options: [option('First'), option('Second')] })) },
  write: { title: 'Course', modules: [1, 2].map((number) => ({ title: `Module ${number}`, reason: 'Why', lessons: [lesson, lesson] })), project },
  change: { summary: 'Done', title: 'Course', modules: [{ number: 1, title: 'Module', reason: 'Why', lessons: [{ number: 1, ...lesson }] }], project },
};

const ok = (data: unknown) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] });
export const busy = () => new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 503 });
export const dailyLimit = () => new Response('{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', { status: 429 });
export const refusal = { teaches: '', category: 'violence' };

// Answers each step with its next prepared reply, and then normally. Returns the requests in the order they were sent.
// Each reply takes a moment. A request sent before the earlier one was answered gets a "+", so a list without it proves the order.
export const answer = (replies: Partial<Record<Step, unknown[]>> = {}) => {
  const sent = Object.assign([] as string[], { prompts: [] as string[] });
  let open = 0;
  Object.defineProperty(sent, 'prompts', { enumerable: false }); // so the list can be compared
  vi.stubGlobal('fetch', async (url: string, { body }: { body: string }) => {
    const prompt: string = JSON.parse(body).contents[0].parts[0].text;
    const step = MARKS.find(([, mark]) => prompt.includes(mark))![0];
    sent.push(`${open > 0 ? '+' : ''}${step} ${url.match(/models\/(.*):/)![1]}`);
    sent.prompts.push(prompt);
    const reply = replies[step]?.shift() ?? NORMAL[step];
    open += 1;
    try {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return typeof reply === 'function' ? await reply() : ok(reply);
    } finally {
      open -= 1;
    }
  });
  return sent;
};
export const steps = (sent: string[]) => sent.map((line) => line.split(' ')[0]);
