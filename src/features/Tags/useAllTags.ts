'use client';

import { useEffect, useState } from 'react';

export type TagCount = { tag: string; count: number };

export const useAllTags = () => {
  const [tags, setTags] = useState<TagCount[] | 'error'>();
  useEffect(() => {
    fetch('/api/tags?all=1')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(({ tags }) => setTags(tags))
      .catch(() => setTags('error'));
  }, []);
  return tags;
};
