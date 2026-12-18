'use client';

type SegmentedProps<T extends string> = {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (tab: T) => void;
  full?: boolean;
};

export const Segmented = <
  T extends 'related' | 'popular' | 'categories' | 'az',
>({
  tabs,
  value,
  onChange,
  full = false,
}: SegmentedProps<T>) => {
  return (
    <div
      role="tablist"
      className={`gap-1 rounded-full border border-line bg-background-darker p-1 ${full ? 'flex w-full' : 'inline-flex'}`}
    >
      {tabs.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-semibold text-[13px] transition-colors duration-150 ${full ? 'flex-auto text-center' : ''} ${
            value === id
              ? 'bg-primary-dark text-foreground'
              : 'text-muted hover:text-foreground'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
};
