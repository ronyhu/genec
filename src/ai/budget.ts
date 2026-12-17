// Limits how many requests a test may send to the real Gemini, such as GEMINI_BUDGET=gemini-3.5-flash-lite:8
// The app itself runs without a budget.
const left = process.env.GEMINI_BUDGET
  ? new Map(process.env.GEMINI_BUDGET.split(',').map((part) => [part.split(':')[0], Number(part.split(':')[1]) || 0]))
  : null;

export class BudgetUsedUp extends Error {}

// Called before every request, so failed ones and retries count too.
export const spendRequest = (model: string) => {
  if (!left) return;
  const count = left.get(model) ?? 0;
  if (count < 1) throw new BudgetUsedUp(`The approved budget for ${model} is used up.`);
  left.set(model, count - 1);
};

// The scripts in quality-test/ refuse to start without one.
export const requireBudget = () => {
  if (left) return;
  console.error('This uses real Gemini requests. Get the user\'s approval, then set GEMINI_BUDGET=model:requests[,model:requests].');
  process.exit(1);
};
