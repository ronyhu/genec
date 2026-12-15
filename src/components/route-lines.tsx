import { smoothPath, type Point } from './smooth-path';

// Many possible routes, with one highlighted: the learner's own.
const ROUTES = 17;
const MAIN = 9;
const STEPS = 14;
const DOT = 8; // the step where the learner is now

const routePoints = (route: number): Point[] => {
  const t = route / (ROUTES - 1);
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const x = step / STEPS;
    const bend = (38 * Math.sin(x * 5.2 + 0.6) + 18 * Math.sin(x * 9 + t * 2.6)) * (0.55 + 0.75 * Math.sin(Math.PI * x));
    return [x * 1000, 20 + t * 190 + bend - 34 * x * (t - 0.5)];
  });
};

const routes = Array.from({ length: ROUTES }, (_, route) => smoothPath(routePoints(route)));
const main = routePoints(MAIN);
const progress = smoothPath(main, DOT);

// Starts at the side where reading starts, so it flips in Hebrew.
export const RouteLines = ({ className }: { className?: string }) => {
  return (
    <div aria-hidden="true" className={`rtl:-scale-x-100 ${className}`}>
      <svg viewBox="0 0 1000 230" preserveAspectRatio="none" className="size-full fill-none [&_path]:[vector-effect:non-scaling-stroke]">
        {routes.map((path, route) => route !== MAIN && <path key={route} d={path} className="stroke-route opacity-70" />)}
        <path d={routes[MAIN]} className="stroke-route-main" strokeWidth="1.5" />
        <path d={progress} className="stroke-accent" strokeWidth="2.5" />
      </svg>
      <span
        className="absolute size-3 -translate-1/2 rounded-full border-[2.5px] border-accent bg-panel"
        style={{ left: `${main[DOT][0] / 10}%`, top: `${(main[DOT][1] / 230) * 100}%` }}
      />
    </div>
  );
};
