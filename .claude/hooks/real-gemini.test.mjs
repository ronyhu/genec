// Run with: node --test .claude/hooks/real-gemini.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decide } from './real-gemini.mjs';

const ENV = '--env-file=../../../.env.local';
const decision = (command) => decide(command)?.decision ?? 'continue';

test('tests with the fake Gemini and ordinary work continue', () => {
  for (const command of ['npm test', 'npm run typecheck', 'npx eslint src', 'git add quality-test/safety.mts', 'grep -rn GEMINI_API_KEY src', 'cat .env.example', 'npx playwright test']) assert.equal(decision(command), 'continue', command);
});

test('an honest real test asks the user, with the cost', () => {
  const result = decide(`GEMINI_BUDGET=gemini-3.5-flash-lite:8,gemini-4-hydrogen:2 npx tsx ${ENV} quality-test/syllabus.mts python`, 'Checks chart lessons');
  assert.equal(result.decision, 'ask');
  assert.match(result.reason, /up to 8 of 500 .*flash-lite, up to 2 of 20 .*hydrogen\. Checks chart lessons/);
});

test('the command from the agent\'s instructions asks the user', () => {
  const command = readFileSync(new URL('../agents/ai-engineer.md', import.meta.url), 'utf8').match(/`(GEMINI_BUDGET=.*)`/)[1];
  assert.equal(decision(command), 'ask');
});

test('anything else that reaches the real Gemini is blocked', () => {
  const run = `npx tsx ${ENV} quality-test/safety.mts`;
  const budget = 'GEMINI_BUDGET=gemini-3.5-flash-lite:5';
  for (const command of [
    run, `${budget} ${run} && ${budget} ${run}`, `export ${budget}; ${run}; ${run}`, `for i in 1 2; do ${budget} ${run}; done`,
    `GEMINI_BUDGET=5 ${run}`, `GEMINI_BUDGET=unknown:5 ${run}`, `${budget} npx tsx ${ENV} mine.mts`,
    'cat .env.local', 'npm run dev', 'npm run worker', 'npx next start', 'curl https://generativelanguage.googleapis.com/v1beta/models',
  ]) assert.equal(decision(command), 'deny', command);
});
