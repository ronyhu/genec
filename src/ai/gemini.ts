// The only file that talks to Gemini. Replacing the provider means replacing this file.
import { z } from 'zod';
import { spendRequest } from './budget';

// Tests point GEMINI_URL at a small local server with prepared replies, so they never use the real service.
const url = () => process.env.GEMINI_URL ?? 'https://generativelanguage.googleapis.com';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Reply = { promptFeedback?: { blockReason?: string }; candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] };

// Gemini's own filters are off by default, so every request turns them on. They are a second layer, next to checkSafety.
const safetySettings = ['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT']
  .map((name) => ({ category: `HARM_CATEGORY_${name}`, threshold: 'BLOCK_MEDIUM_AND_ABOVE' }));
const BLOCKED = ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'];

// Gemini refused the content itself. Asking again would be wrong, unlike when it's only busy.
export class GeminiBlocked extends Error {}

// The free daily limit is used up. It resets at midnight Pacific time.
export class GeminiDailyLimit extends Error {}

// Sends a prompt and returns an answer in the given shape.
// Gemini is often overloaded for a few seconds, so it tries again, up to `tries` times.
export const askGemini = async <Shape extends z.ZodType>({ model, prompt, shape, tries, timeout, temperature }: {
  model: string;
  prompt: string;
  shape: Shape;
  tries: number;
  timeout: number; // milliseconds for each try
  temperature?: number; // 0 gives the most consistent answers
}): Promise<z.infer<Shape>> => {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('GEMINI_API_KEY is missing in .env.local.');
  for (let attempt = 1; ; attempt++) {
    spendRequest(model);
    try {
      const response = await fetch(`${url()}/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          safetySettings,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature, responseMimeType: 'application/json', responseJsonSchema: z.toJSONSchema(shape, { io: 'input' }) },
        }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) {
        const details = await response.text();
        if (response.status === 429 && details.includes('PerDay')) throw new GeminiDailyLimit(`The daily limit of ${model} is used up`);
        throw new Error(`${model} answered ${response.status}: ${details.slice(0, 500)}`, { cause: response.status });
      }
      const reply: Reply = await response.json();
      const reason = reply.promptFeedback?.blockReason ?? reply.candidates?.[0]?.finishReason;
      if (reply.promptFeedback?.blockReason || (reason && BLOCKED.includes(reason))) throw new GeminiBlocked(`Gemini blocked the content: ${reason}`);
      const text = (reply.candidates?.[0]?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? '').join('');
      return shape.parse(JSON.parse(text));
    } catch (error) {
      // Every failed request is logged, also when the next one succeeds. Otherwise nobody sees how busy each model is.
      console.warn(`${model}, request ${attempt} of ${tries} failed: ${error instanceof Error ? `${error.name}: ${error.message.slice(0, 150)}` : 'unknown'}`);
      // 4xx means the request itself is refused, for example at the daily limit. Trying again won't help.
      const status = error instanceof Error && typeof error.cause === 'number' ? error.cause : null;
      if (error instanceof GeminiBlocked || error instanceof GeminiDailyLimit || attempt >= tries || (status && status < 500)) throw error;
      await sleep(1500 * attempt);
    }
  }
};
