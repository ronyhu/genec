// Confirms that both keys work. Never prints them. Gemini gets one safety check, through the app's own code.
// Usage: GEMINI_BUDGET=gemini-3.5-flash-lite:3 npx tsx --env-file=.env.local quality-test/check-keys.mts
import { requireBudget } from '../src/ai/budget';
import { checkSafety } from '../src/ai/safety';

requireBudget();

const checks: Record<string, () => Promise<void>> = {
  Gemini: async () => {
    const result = await checkSafety({ subject: 'Python' });
    if (typeof result === 'string') throw new Error(`the safety check answered ${result}`);
  },
  Tavily: async () => {
    const key = process.env.TAVILY_API_KEY?.trim();
    if (!key) throw new Error('TAVILY_API_KEY is missing in .env.local.');
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: 'Python for loop documentation', search_depth: 'basic', max_results: 1 }),
    });
    if (!response.ok) throw new Error(`it answered ${response.status}`);
  },
};
for (const [name, run] of Object.entries(checks)) {
  try {
    await run();
    console.log(`${name} works`);
  } catch (error) {
    console.log(`${name} failed: ${error instanceof Error ? error.message : 'unknown'}`);
    process.exitCode = 1;
  }
}
