'use client';

import { type ComponentProps, useLayoutEffect, useRef, useState } from 'react';

type ClampedTextProps = ComponentProps<'p'> & {
  moreLabel: string;
  lessLabel: string;
};

export const ClampedText = ({
  moreLabel,
  lessLabel,
  className = '',
  children,
  ...props
}: ClampedTextProps) => {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: children is the text that must be re-measured
  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element || expanded) return;
    const measure = () =>
      setOverflowing(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [expanded, children]);

  return (
    <>
      <p
        ref={textRef}
        className={`${className} ${expanded ? '' : 'line-clamp-6'}`}
        {...props}
      >
        {children}
      </p>
      {overflowing || expanded ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="mt-1 self-start font-semibold text-[13px] text-primary focus-visible:text-primary-light active:opacity-70"
        >
          {expanded ? lessLabel : moreLabel}
        </button>
      ) : null}
    </>
  );
};
