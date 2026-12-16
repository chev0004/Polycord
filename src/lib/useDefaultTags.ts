'use client';

import { useEffect, useSyncExternalStore } from 'react';
import {
  type DefaultTagData,
  defaultTagsVersion,
  setDefaultTags,
  subscribeDefaultTags,
} from './defaultTags';

export const useDefaultTagsVersion = () =>
  useSyncExternalStore(subscribeDefaultTags, defaultTagsVersion, () => 0);

export const useDefaultTagsSync = () => {
  useEffect(() => {
    fetch('/api/tags/defaults')
      .then((response) => (response.ok ? response.json() : null))
      .then((data: DefaultTagData | null) => data && setDefaultTags(data))
      .catch(() => undefined);
  }, []);
};
