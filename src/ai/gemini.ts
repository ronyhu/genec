// The only file that talks to Gemini. Replacing the provider means replacing this file.
import { z } from 'zod';

// Tests point GEMINI_URL at a small local server with prepared replies, so they never use the real service.
const url = () => process.env.GEMINI_URL ?? 'https://generativelanguage.googleapis.com';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Reply = { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };

// Sends a prompt and returns an answer in the given shape.
// Gemini is often overloaded for a few seconds, so it tries again, up to `tries` times.
export const askGemini = async <Shape extends z.ZodType>({ model, prompt, shape, tries, timeout }: {
  model: string;
  prompt: string;
  shape: Shape;
  tries: number;
  timeout: number; // milliseconds for each try
}): Promise<z.infer<Shape>> => {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error('GEMINI_API_KEY is missing in .env.local.');
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${url()}/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: z.toJSONSchema(shape) },
        }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw new Error(`Gemini answered ${response.status}`, { cause: response.status });
      const reply: Reply = await response.json();
      const text = (reply.candidates?.[0]?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? '').join('');
      return shape.parse(JSON.parse(text));
    } catch (error) {
      // 4xx means the request itself is refused, for example at the daily limit. Trying again won't help.
      const status = error instanceof Error && typeof error.cause === 'number' ? error.cause : null;
      if (attempt >= tries || (status && status < 500)) throw error;
      await sleep(1500 * attempt);
    }
  }
};
