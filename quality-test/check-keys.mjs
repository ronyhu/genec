// Confirms that both keys work. Never prints them.
import { askGemini, searchWeb, requireKeys, MODEL } from './api.mjs';

requireKeys();
const checks = {
  [`Gemini (${MODEL})`]: () => askGemini('Reply with ok set to true.', { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] }),
  Tavily: () => searchWeb('Python for loop documentation'),
};
for (const [name, run] of Object.entries(checks)) {
  try {
    await run();
    console.log(`✓ ${name} works`);
  } catch (error) {
    console.log(`✗ ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}
