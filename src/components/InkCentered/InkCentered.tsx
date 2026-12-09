'use client';

import { useLayoutEffect, useRef, useState } from 'react';

const NO_SHIFT = { x: 0, y: 0 };

export const InkCentered = ({ text }: { text: string }) => {
  const label = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(NO_SHIFT);

  useLayoutEffect(() => {
    const element = label.current;
    const canvas = document.createElement('canvas').getContext('2d');
    if (!element || !canvas) return;
    const center = () => {
      const style = getComputedStyle(element);
      canvas.font = style.font;
      canvas.letterSpacing = style.letterSpacing;
      const shown =
        style.textTransform === 'uppercase'
          ? text.toLocaleUpperCase(document.documentElement.lang || undefined)
          : text;
      const ink = canvas.measureText(shown);
      const leftGap = -ink.actualBoundingBoxLeft;
      const rightGap = ink.width - ink.actualBoundingBoxRight;
      const inkMiddle =
        (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2;
      const lineMiddle =
        (ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
      setShift({ x: (rightGap - leftGap) / 2, y: inkMiddle - lineMiddle });
    };
    center();
    document.fonts.ready.then(center);
    document.fonts.addEventListener('loadingdone', center);
    return () => document.fonts.removeEventListener('loadingdone', center);
  }, [text]);

  return (
    <span ref={label} style={{ translate: `${shift.x}px ${shift.y}px` }}>
      {text}
    </span>
  );
};
