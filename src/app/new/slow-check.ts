// Next.js runs the actions of one page one at a time. A check that waits for Gemini would hold up everything else, even deleting.
// So the work goes on by itself, and each call waits for it only briefly. The browser calls again while the answer is "working".
const SHORT = 2000;
const KEEP = 15_000; // an answer that nobody came back for is forgotten

const store = globalThis as { slowChecks?: Map<string, Promise<unknown>> };
const running = (store.slowChecks ??= new Map());

// `work` runs outside the request, so it can't use cookies, the current user or refresh().
export const inShortCalls = async <Result>(key: string, work: () => Promise<Result>): Promise<Result | 'working'> => {
  let current = running.get(key) as Promise<Result> | undefined;
  if (!current) {
    current = work();
    running.set(key, current);
    const forget = () => setTimeout(() => running.get(key) === current && running.delete(key), KEEP).unref();
    current.then(forget, forget);
  }
  const result = await Promise.race([current, new Promise<'working'>((resolve) => setTimeout(resolve, SHORT, 'working'))]);
  if (result !== 'working' && running.get(key) === current) running.delete(key);
  return result;
};
