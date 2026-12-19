import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import {
  LABEL_HIDDEN,
  LABEL_SHOWN,
  labelMotion,
  PILL_COMPACT,
  PILL_EXPANDED,
} from './dockMotion';

const EASE = 'cubic-bezier(0.16,1,0.3,1)';

const measuredClassName = 'invisible absolute max-w-[14rem] whitespace-nowrap';

const useWidth = () => {
  const ref = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
};

type DockBumpPillProps = {
  compact: boolean;
  className: string;
  icon: ReactNode;
  label: string | undefined;
  readyLabel: string;
  cooldownSample: string;
};

export const DockBumpPill = ({
  compact,
  className,
  icon,
  label,
  readyLabel,
  cooldownSample,
}: DockBumpPillProps) => {
  const [readyRef, readyWidth] = useWidth();
  const [sampleRef, sampleWidth] = useWidth();
  const { delay, duration, easing } = labelMotion(
    label === readyLabel ? readyWidth : sampleWidth,
    compact,
  );
  const wipe = `${duration}ms ${easing} ${delay}ms`;

  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute inset-0 flex items-center justify-center font-bold font-figtree text-base will-change-[transform,clip-path] peer-active:[scale:0.98] ${className}`}
      style={{
        clipPath: compact ? PILL_COMPACT : PILL_EXPANDED,
        translate: compact ? '0px var(--bump-drop)' : '0px 0px',
        transition: `translate 500ms ${EASE}, clip-path 600ms ${EASE}, background-color 200ms ${EASE}, scale 200ms ${EASE}`,
      }}
    >
      <span ref={readyRef} className={measuredClassName}>
        {readyLabel}
      </span>
      <span ref={sampleRef} className={measuredClassName}>
        {cooldownSample}
      </span>
      <span
        className="flex items-center"
        style={{
          transform: compact ? 'translateY(-2px)' : 'none',
          transition: `transform 600ms ${EASE}`,
        }}
      >
        <span
          className="flex items-center"
          style={{
            translate: compact ? '4px' : '0px',
            transform: compact
              ? 'translateX(calc(50% - 16px))'
              : 'translateX(0px)',
            transition: `translate 500ms ${EASE}, transform ${wipe}`,
          }}
        >
          <span className="flex w-6 justify-center">{icon}</span>
          <span
            className="relative ml-2 max-w-[14rem] overflow-hidden whitespace-nowrap"
            style={{
              left: compact ? '0px' : '-2px',
              translate: compact ? '-8px' : '0px',
              clipPath: compact ? LABEL_HIDDEN : LABEL_SHOWN,
              opacity: compact ? 0 : 1,
              transition: `translate 500ms ${EASE}, clip-path ${wipe}, opacity 500ms ${EASE}`,
            }}
          >
            {label}
          </span>
        </span>
      </span>
    </span>
  );
};
