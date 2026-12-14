import { useEffect, useState } from 'react';

const TOP_ZONE = 80;
const STEP = 8;

export const useScrollCollapsed = () => {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let anchor = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < TOP_ZONE) {
        setCollapsed(false);
        anchor = y;
      } else if (y - anchor > STEP) {
        setCollapsed(true);
        anchor = y;
      } else if (anchor - y > STEP) {
        setCollapsed(false);
        anchor = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return collapsed;
};
