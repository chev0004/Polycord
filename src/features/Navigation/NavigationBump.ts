import { createContext, useContext } from 'react';
import type { BumpProfileResponse } from '@/features/Discovery/bumpProfileRequest';

export const NavigationBumpContext = createContext<{
  bump: () => void;
  requestBump: () => Promise<BumpProfileResponse | undefined>;
  isBumping: boolean;
  readyAt?: string;
  lastBump?: BumpProfileResponse;
} | null>(null);

export const useNavigationBump = () => useContext(NavigationBumpContext);
