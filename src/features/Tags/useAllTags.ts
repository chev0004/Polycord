'use client';

import { useSyncExternalStore } from 'react';

export type TagCount = { tag: string; count: number };

const STALE_MS = 60_000;

const listeners = new Set<() => void>();
let tags: TagCount[] | 'error' | undefined;
let cachedAt = 0;
let pending: Promise<TagCount[]> | undefined;

const publish = (next: typeof tags) => {
  tags = next;
  for (const listener of listeners) listener();
};

export const prefetchAllTags = () => {
  if (Array.isArray(tags) && Date.now() - cachedAt < STALE_MS) {
    return Promise.resolve(tags);
  }
  if (pending) return pending;

  const request: Promise<TagCount[]> = fetch('/api/tags?all=1')
    .then((response) => {
      if (!response.ok) throw new Error('Failed to load tags');
      return response.json() as Promise<{ tags: TagCount[] }>;
    })
    .then(({ tags: result }) => {
      if (pending === request) {
        cachedAt = Date.now();
        publish(result);
      }
      return result;
    })
    .catch((error: unknown) => {
      if (pending === request && tags === undefined) publish('error');
      throw error;
    })
    .finally(() => {
      if (pending === request) pending = undefined;
    });
  pending = request;
  return request;
};

export const invalidateAllTags = () => {
  pending = undefined;
  publish(undefined);
  if (listeners.size) prefetchAllTags().catch(() => {});
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  prefetchAllTags().catch(() => {});
  return () => listeners.delete(listener);
};

export const useAllTags = () =>
  useSyncExternalStore(
    subscribe,
    () => tags,
    () => undefined,
  );
