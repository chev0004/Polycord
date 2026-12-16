'use client';

import { useEffect, useState } from 'react';

export type TagCount = { tag: string; count: number };

const STALE_MS = 60_000;

let cached: { tags: TagCount[]; at: number } | undefined;
let pending: Promise<TagCount[]> | undefined;

export const prefetchAllTags = () => {
  if (cached && Date.now() - cached.at < STALE_MS) {
    return Promise.resolve(cached.tags);
  }
  pending ??= fetch('/api/tags?all=1')
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then(({ tags }: { tags: TagCount[] }) => {
      cached = { tags, at: Date.now() };
      return tags;
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
};

export const useAllTags = () => {
  const [tags, setTags] = useState<TagCount[] | 'error' | undefined>(
    cached?.tags,
  );
  useEffect(() => {
    prefetchAllTags()
      .then(setTags)
      .catch(() => setTags((previous) => previous ?? 'error'));
  }, []);
  return tags;
};
