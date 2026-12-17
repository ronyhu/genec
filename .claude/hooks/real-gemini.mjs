// Runs before every terminal command of the ai-engineer agent. Claude Code sends the command as JSON.
// No answer lets the command continue as usual. "ask" shows it to the user, and "deny" blocks it.
// It guards against mistakes. It isn't a security wall against a program that tries to hide what it does.
import { pathToFileURL } from 'node:url';

const DAILY = { 'gemini-4-hydrogen': 20, 'gemini-3.5-flash-lite': 500 };
const USES_KEY = /\.env(?!\.example)\b|generativelanguage\.googleapis|GEMINI_API_KEY=/;
const RUNS_APP = /\bnpm (run )?(dev|start|worker)\b|\bnext (dev|start)\b|src\/worker\/index/;
const RUNS_TEST = /\b(tsx|node)\b[^;&|\n]*quality-test\/[\w-]+\.m[jt]s/g;
const REPEATS = /\b(for|while|until|xargs|watch|repeat|parallel)\b/;

export const decide = (command, description = '') => {
  const runs = command.match(RUNS_TEST) ?? [];
  if (RUNS_APP.test(command)) return { decision: 'deny', reason: 'The app and the worker use the real Gemini, and only the lead runs them.' };
  if (!USES_KEY.test(command) && runs.length === 0) return null;
  const budgets = [...command.matchAll(/\bGEMINI_BUDGET=["']?([\w.:,-]+)/g)].map((match) => match[1]);
  if (runs.length !== 1 || budgets.length !== 1 || REPEATS.test(command)) {
    return { decision: 'deny', reason: 'Real Gemini: run exactly one quality-test script in one command, with GEMINI_BUDGET=model:requests[,model:requests]. The user is then asked.' };
  }
  const parts = budgets[0].split(',').map((part) => part.split(':'));
  if (parts.some(([model, count]) => !DAILY[model] || !/^[1-9]\d*$/.test(count ?? ''))) {
    return { decision: 'deny', reason: `GEMINI_BUDGET must name each model and its requests. Known models: ${Object.keys(DAILY).join(', ')}.` };
  }
  const cost = parts.map(([model, count]) => `up to ${count} of ${DAILY[model]} daily requests of ${model}`).join(', ');
  return { decision: 'ask', reason: `Real Gemini test: ${cost}. ${description}`.trim() };
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result;
  try {
    let input = '';
    for await (const chunk of process.stdin) input += chunk;
    const { command, description } = JSON.parse(input).tool_input;
    result = decide(command, description);
  } catch (error) {
    result = { decision: 'deny', reason: `The real Gemini check failed: ${error.message}` };
  }
  if (result) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: result.decision, permissionDecisionReason: result.reason } }));
}
