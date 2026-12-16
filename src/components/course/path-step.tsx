import { CheckIcon } from '../icons';

const markers = {
  done: 'border-accent bg-accent text-on-accent',
  current: 'border-accent bg-panel',
  ahead: 'border-route-main bg-panel',
};

// One stop on the course path: a marker on the line, with its content beside it.
export const PathStep = ({ state = 'ahead', last, children }: { state?: keyof typeof markers; last?: boolean; children: React.ReactNode }) => (
  <li className={`relative ps-9 sm:ps-11 ${last ? '' : 'pb-4'}`}>
    {!last && <span aria-hidden="true" className={`absolute start-[7px] top-8 -bottom-8 w-[1.5px] ${state === 'done' ? 'bg-accent' : 'bg-route-main'}`} />}
    <span aria-hidden="true" className={`absolute start-0 top-6 grid size-4 place-items-center rounded-full border-[2.5px] [&_svg]:size-3 ${markers[state]}`}>
      {state === 'done' && <CheckIcon />}
    </span>
    {children}
  </li>
);
