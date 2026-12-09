import { useCallback, useSyncExternalStore } from 'react';

export const DISCOVERY_LAYOUTS = ['packed', 'aligned'] as const;
export type DiscoveryLayout = (typeof DISCOVERY_LAYOUTS)[number];
export const DEFAULT_LAYOUT: DiscoveryLayout = 'packed';

const STORAGE_KEY = 'polycord_discovery_layout';
const listeners = new Set<() => void>();

const isLayout = (value: string | null): value is DiscoveryLayout =>
  DISCOVERY_LAYOUTS.some((layout) => layout === value);

const read = () => {
  const stored = localStorage.getItem(STORAGE_KEY);
  return isLayout(stored) ? stored : DEFAULT_LAYOUT;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

export const useDiscoveryLayout = () => {
  const layout = useSyncExternalStore(subscribe, read, () => DEFAULT_LAYOUT);
  const setLayout = useCallback((next: DiscoveryLayout) => {
    localStorage.setItem(STORAGE_KEY, next);
    for (const listener of listeners) listener();
  }, []);
  return [layout, setLayout] as const;
};

export const layoutLabelKeys: Record<DiscoveryLayout, string> = {
  packed: 'layoutPacked',
  aligned: 'layoutAligned',
};
