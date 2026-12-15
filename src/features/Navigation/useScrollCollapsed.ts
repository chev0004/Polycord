import { useEffect, useState } from 'react';

const TOP_ZONE = 80;
const STEP = 8;

export const useScrollCollapsed = () => {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    let layoutHeight = window.innerHeight;
    let visibleHeight = viewport?.height;
    let anchor = window.scrollY;
    let frame: number | undefined;

    const update = () => {
      frame = undefined;
      const y = window.scrollY;
      const nextLayoutHeight = window.innerHeight;
      const nextVisibleHeight = viewport?.height;
      const resized =
        nextLayoutHeight !== layoutHeight ||
        nextVisibleHeight !== visibleHeight;
      layoutHeight = nextLayoutHeight;
      visibleHeight = nextVisibleHeight;

      if (resized) {
        // Browser controls can change the scroll offset without reversing a swipe.
        anchor = y;
        return;
      }

      if (y >= TOP_ZONE && Math.abs(y - anchor) <= STEP) return;
      setCollapsed(y >= TOP_ZONE && y > anchor);
      anchor = y;
    };

    const scheduleUpdate = () => {
      frame ??= window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    viewport?.addEventListener('resize', scheduleUpdate);

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      viewport?.removeEventListener('resize', scheduleUpdate);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);

  return collapsed;
};
