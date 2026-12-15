import { useEffect, useState } from 'react';

const TOP_ZONE = 80;
const STEP = 8;

export const useScrollCollapsed = () => {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const scroller = document.scrollingElement ?? document.documentElement;
    let anchor = window.scrollY;
    let frame: number | undefined;

    const update = () => {
      frame = undefined;
      const scrollLimit = Math.max(
        0,
        scroller.scrollHeight - scroller.clientHeight,
      );
      const y = Math.max(0, window.scrollY);
      anchor = Math.min(anchor, scrollLimit);
      if (y === anchor || (y >= TOP_ZONE && Math.abs(y - anchor) <= STEP))
        return;
      setCollapsed(y >= TOP_ZONE && y > anchor);
      anchor = y;
    };

    const scheduleUpdate = () => {
      frame ??= window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);

  return collapsed;
};
