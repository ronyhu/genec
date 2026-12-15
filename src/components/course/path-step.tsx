// One stop on the course path: a marker on the line, with its content beside it.
export const PathStep = ({ active, last, children }: { active?: boolean; last?: boolean; children: React.ReactNode }) => (
  <li className={`relative ps-9 sm:ps-11 ${last ? '' : 'pb-4'}`}>
    {!last && <span aria-hidden="true" className="absolute start-[7px] top-8 -bottom-8 w-[1.5px] bg-route-main" />}
    <span
      aria-hidden="true"
      className={`absolute start-0 top-6 size-4 rounded-full border-[2.5px] bg-panel ${active ? 'border-accent' : 'border-route-main'}`}
    />
    {children}
  </li>
);
