'use client';

import { type ComponentProps, useLayoutEffect, useRef, useState } from 'react';
import { MdKeyboardArrowDown, MdKeyboardArrowUp } from 'react-icons/md';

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
        className={`${className} ${
          expanded
            ? ''
            : `line-clamp-6 ${overflowing ? '[-webkit-mask-image:linear-gradient(#000_calc(100%-3rem),transparent)] [mask-image:linear-gradient(#000_calc(100%-3rem),transparent)]' : ''}`
        }`}
        {...props}
      >
        {children}
      </p>
      {overflowing || expanded ? (
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-line" />
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-0.5 py-1 font-medium text-[13px] text-soft transition-colors hover:text-foreground focus-visible:text-foreground active:opacity-70"
          >
            {expanded ? lessLabel : moreLabel}
            {expanded ? (
              <MdKeyboardArrowUp size={16} />
            ) : (
              <MdKeyboardArrowDown size={16} />
            )}
          </button>
          <div className="h-px flex-1 bg-line" />
        </div>
      ) : null}
    </>
  );
};
