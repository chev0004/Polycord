export const chipClasses = (on: boolean) =>
  `inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:cursor-not-allowed disabled:opacity-40 ${
    on
      ? 'border-primary-dark bg-primary-dark text-foreground'
      : 'border-transparent bg-primary-darker text-primary-light hover:bg-primary-dark'
  }`;
