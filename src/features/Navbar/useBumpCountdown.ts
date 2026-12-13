import { useEffect, useState } from 'react';

const formatBumpCooldown = (ms: number) => {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

export const useBumpCountdown = (bumpReadyAt?: string) => {
  const [now, setNow] = useState(() => Date.now());
  const readyTime = bumpReadyAt ? new Date(bumpReadyAt).getTime() : 0;
  const remainingMs = Math.max(0, readyTime - now);

  useEffect(() => {
    if (readyTime <= Date.now()) {
      return;
    }

    setNow(Date.now());
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= readyTime) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [readyTime]);

  return remainingMs > 0 ? formatBumpCooldown(remainingMs) : null;
};
