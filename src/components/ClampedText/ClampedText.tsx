'use client';

import {
  type ComponentProps,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { MdKeyboardArrowDown } from 'react-icons/md';

type ClampedTextProps = ComponentProps<'p'> & {
  moreLabel: string;
  lessLabel: string;
};

export const ClampedText = ({
  moreLabel,
  lessLabel,
  className = '',
  children,
  id,
  style,
  ...props
}: ClampedTextProps) => {
  const generatedId = useId();
  const textId = id ?? generatedId;
  const textRef = useRef<HTMLParagraphElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [expandedHeight, setExpandedHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const text = textRef.current;
    const content = contentRef.current;
    if (!text || !content) return;

    const measure = () => {
      const height = content.offsetHeight;
      const lineHeight = Number.parseFloat(getComputedStyle(text).lineHeight);
      setExpandedHeight(height > lineHeight * 6 + 1 ? height + 1 : null);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const overflowing = expandedHeight !== null;
  const showingFullText = expanded && overflowing;

  return (
    <>
      <p
        ref={textRef}
        id={textId}
        className={`max-h-[6lh] overflow-hidden leading-normal motion-safe:transition-[max-height] motion-safe:duration-[240ms] ${className} ${
          overflowing && !showingFullText
            ? '[-webkit-mask-image:linear-gradient(#000_calc(100%-3rem),transparent)] [mask-image:linear-gradient(#000_calc(100%-3rem),transparent)]'
            : ''
        }`}
        style={
          showingFullText ? { ...style, maxHeight: expandedHeight } : style
        }
        {...props}
      >
        <span ref={contentRef} className="block">
          {children}
        </span>
      </p>
      {overflowing ? (
        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-line" />
          <button
            type="button"
            aria-controls={textId}
            aria-expanded={showingFullText}
            onClick={() => setExpanded((value) => !value)}
            className="flex items-center gap-0.5 py-1 font-medium text-[13px] text-soft hover:text-foreground focus-visible:text-foreground active:opacity-70 motion-safe:transition-[color,opacity,transform] motion-safe:active:scale-95"
          >
            {showingFullText ? lessLabel : moreLabel}
            <MdKeyboardArrowDown
              aria-hidden="true"
              size={16}
              className={`motion-safe:transition-transform motion-safe:duration-[240ms] ${
                showingFullText ? 'rotate-180' : ''
              }`}
            />
          </button>
          <div className="h-px flex-1 bg-line" />
        </div>
      ) : null}
    </>
  );
};
