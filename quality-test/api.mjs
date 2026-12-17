import { requireBudget, spendRequest } from '../src/ai/budget.ts';

requireBudget();
export const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const PAUSE_MS = Number(process.env.PAUSE_MS ?? 13_000); // stays under 5 requests a minute

let overloads = 0;
export const overloadCount = () => overloads;
export const usage = { requests: 0, inputTokens: 0, outputTokens: 0, searches: 0 };

export function requireKeys() {
  const missing = ['GEMINI_API_KEY', 'TAVILY_API_KEY'].filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    console.error(`Missing in .env.local: ${missing.join(', ')}`);
    process.exit(1);
  }
}

// Sends a prompt to Gemini and returns JSON that follows the schema.
export async function askGemini(prompt, schema, attempt = 1) {
  if (usage.requests > 0) await sleep(PAUSE_MS);
  spendRequest(MODEL);
  usage.requests += 1;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(90_000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema },
    }),
  });
  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status >= 500 && attempt < 6) {
      overloads += 1;
      console.error(`  ${MODEL}: ${res.status}, trying again`);
      await sleep(PAUSE_MS * attempt); // the service is often overloaded, so wait longer each time
      return askGemini(prompt, schema, attempt + 1);
    }
    const quotas = (body.error?.details ?? []).flatMap((d) => d.violations ?? []).map((v) => `${v.quotaId}=${v.quotaValue}`);
    throw new Error(`Gemini ${res.status}: ${body.error?.message?.split('\n')[0] ?? 'unknown error'} ${quotas.join(', ')}`);
  }
  usage.inputTokens += body.usageMetadata?.promptTokenCount ?? 0;
  usage.outputTokens += (body.usageMetadata?.candidatesTokenCount ?? 0) + (body.usageMetadata?.thoughtsTokenCount ?? 0);

  const candidate = body.candidates?.[0];
  const text = (candidate?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
  try {
    const data = JSON.parse(text);
    const missing = (schema.required ?? []).filter((key) => !(key in data));
    if (missing.length) throw new Error(`missing fields: ${missing.join(', ')}`);
    return data;
  } catch (error) {
    if (attempt < 3) return askGemini(prompt, schema, attempt + 1);
    throw new Error(`Gemini returned unusable JSON (${candidate?.finishReason ?? 'no reason'}): ${error.message}`);
  }
}

export async function searchWeb(query, { sites = [], since } = {}) {
  usage.searches += 1;
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.TAVILY_API_KEY.trim()}` },
    body: JSON.stringify({ query, search_depth: 'basic', max_results: 8, include_domains: sites, start_date: since }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Tavily ${res.status}: ${JSON.stringify(body.detail ?? body)}`);
  return body.results.map(({ title, url, content }) => ({ title, url, content: content.slice(0, 1500) }));
}
