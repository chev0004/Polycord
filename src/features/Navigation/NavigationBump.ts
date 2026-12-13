import { createContext, useContext } from 'react';
import type { BumpProfileResponse } from '@/features/Discovery/bumpProfileRequest';

export const NavigationBumpContext = createContext<{
  bump: () => void;
  readyAt?: string;
  lastBump?: BumpProfileResponse;
} | null>(null);

export const useNavigationBump = () => useContext(NavigationBumpContext);
