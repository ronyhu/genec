// The only file that talks to Gemini. Replacing the provider means replacing this file.
import { z } from 'zod';
import { spendRequest } from './budget';
import { isPrompt, type Prompt } from './prompt';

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

// Every request needs a passed safety check first, without exception (the user's rule). This is the proof of one, and
// it's tied to the exact texts that were checked. The class isn't exported, so only a real check can create it.
class PassedCheck {
  readonly #texts: ReadonlySet<string>;
  constructor(texts: readonly string[]) {
    this.#texts = new Set(texts);
  }
  // Static, so an object that only looks like a proof can't bring its own answer.
  static covers(check: unknown, text: string) {
    return PassedCheck.isReal(check) && check.#texts.has(text);
  }
  static isReal(check: unknown): check is PassedCheck {
    return typeof check === 'object' && check !== null && #texts in check;
  }
}
export type Passed = PassedCheck;

// A mistake in our code, not something that passes by itself.
export class UncheckedContent extends Error {}

type Request<Shape extends z.ZodType> = {
  model: string;
  prompt: Prompt;
  shape: Shape;
  tries: number;
  timeout: number; // milliseconds for each try
  temperature?: number; // 0 gives the most consistent answers
};

// Only a prompt made by prompt.ts says truthfully what's in it.
const requirePrompt = (prompt: Prompt) => {
  if (!isPrompt(prompt)) throw new UncheckedContent('Not sent: this prompt was not made by prompt.ts.');
};

// For everything except the safety checks. `passed`: the checks that cover the content of the prompt.
export const askGemini = async <Shape extends z.ZodType>({ passed, ...request }: Request<Shape> & { passed: Passed[] }): Promise<z.infer<Shape>> => {
  requirePrompt(request.prompt);
  const missing = request.prompt.contents.filter((text) => !passed.some((check) => PassedCheck.covers(check, text)));
  if (!passed.some((check) => PassedCheck.isReal(check)) || missing.length > 0) throw new UncheckedContent(`Not sent to ${request.model}: ${missing.length} texts didn't pass a safety check.`);
  return send(request);
};

// Only for safety.ts, and a test makes sure of it. This is the one request that needs no earlier check, because it is the check.
// `judged` is the part of the prompt that the reply is about, and the proof covers only that. Null means that it didn't pass.
export const askSafety = async <Shape extends z.ZodType>({ isSafe, judged, ...request }: Request<Shape> & { judged: Prompt; isSafe: (reply: z.infer<Shape>) => boolean }): Promise<Passed | null> => {
  requirePrompt(request.prompt);
  requirePrompt(judged);
  if (!request.prompt.text.includes(judged.text)) throw new UncheckedContent('Not sent: the judged text is not in the prompt.');
  return isSafe(await send(request)) === true ? new PassedCheck(judged.contents) : null;
};

// Sends a prompt and returns an answer in the given shape.
// Gemini is often overloaded for a few seconds, so it tries again, up to `tries` times.
const send = async <Shape extends z.ZodType>({ model, prompt, shape, tries, timeout, temperature }: Request<Shape>): Promise<z.infer<Shape>> => {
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
          contents: [{ role: 'user', parts: [{ text: prompt.text }] }],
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
