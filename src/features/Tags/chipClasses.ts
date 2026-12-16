export const chipClasses = (on: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-[13px] py-1.5 text-[13px] transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:cursor-not-allowed disabled:opacity-40 ${
    on
      ? 'border-primary-dark bg-primary-dark text-foreground'
      : 'border-transparent bg-primary-darker text-primary-light hover:bg-primary-dark'
  }`;
