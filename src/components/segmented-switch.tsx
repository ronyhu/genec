// One form per option. Pressing a button runs the action on the server.
type Option = { value: string; label: string; icon?: React.ReactNode; lang?: string };

export const SegmentedSwitch = ({ label, options, selected, action }: {
  label: string;
  options: Option[];
  selected: string;
  action: (value: string) => Promise<void>;
}) => {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-xl bg-soft p-1">
      {options.map((option) => (
        <form key={option.value} action={action.bind(null, option.value)} className="flex-1">
          <button
            lang={option.lang}
            aria-pressed={option.value === selected}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-3 text-[15px] aria-pressed:bg-panel aria-pressed:font-semibold aria-pressed:shadow-sm lg:min-h-9"
          >
            {option.icon}
            {option.label}
          </button>
        </form>
      ))}
    </div>
  );
};
