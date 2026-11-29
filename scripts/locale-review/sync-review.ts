import {
  lineSource,
  type Review,
  type SharedReview,
  shareLines,
  snapshots,
} from './review-state';
import { loadReview, saveReview } from './storage';

const endpoint = '/review-sync';
const same = (left: unknown, right: unknown) =>
  left === right || JSON.stringify(left) === JSON.stringify(right);
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function merge(base: unknown, local: unknown, remote: unknown): unknown {
  if (same(base, local)) return remote;
  if (!record(local) || !record(remote)) return local;

  const previous = record(base) ? base : {};
  const keys = new Set([
    ...Object.keys(previous),
    ...Object.keys(local),
    ...Object.keys(remote),
  ]);
  return Object.fromEntries(
    [...keys].flatMap((key) => {
      const value = merge(previous[key], local[key], remote[key]);
      return value === undefined ? [] : [[key, value]];
    }),
  );
}

export function mergeReview(
  base: Review | null,
  local: Review,
  remote: Review,
) {
  if (same(base, local)) return remote;
  return merge(
    base && lineChoices(base),
    lineChoices(local),
    lineChoices(remote),
  ) as Review;
}

function lineChoices(review: Review): Review {
  const per = { ...review.per };
  for (const base of snapshots) {
    const snapshot = per[base];
    const picks = Object.fromEntries(
      Object.entries(snapshot.picks).map(([key, choice]) => {
        const { source, ...lines } = choice;
        return [
          key,
          source
            ? {
                ...lines,
                sources: {
                  en: lineSource(choice, 'en'),
                  ja: lineSource(choice, 'ja'),
                },
              }
            : choice,
        ];
      }),
    );
    per[base] = { ...snapshot, picks };
  }
  return { ...review, per };
}

async function readShared(shared: SharedReview | undefined) {
  const response = await fetch(endpoint, {
    cache: 'no-store',
    headers: shared ? { 'if-none-match': `"${shared.revision}"` } : {},
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 304 && shared) return shared;
  if (!response.ok) throw new Error('Shared review is unavailable.');
  return (await response.json()) as SharedReview;
}

async function writeShared(review: Review, revision: number) {
  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      'if-match': `"${revision}"`,
    },
    body: JSON.stringify(review),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok && response.status !== 409)
    throw new Error('Shared review could not be saved.');
  return {
    conflict: response.status === 409,
    shared: (await response.json()) as SharedReview,
  };
}

export function connectReview({
  onReview,
  onReady,
  onStatus,
  onStorageError,
}: {
  onReview: (review: Review | null) => void;
  onReady: (review: Review | null) => void;
  onStatus: (status: string) => void;
  onStorageError: (error: string) => void;
}) {
  let current: Review | null = null;
  let initial: Review | null = null;
  let shared: SharedReview | undefined;
  let closed = false;
  let busy = false;
  let writes = Promise.resolve();
  let editTimer: ReturnType<typeof setTimeout> | undefined;
  let polling: ReturnType<typeof setInterval> | undefined;

  function cache() {
    const review = current;
    const baseline = shared;
    if (!review) return;
    writes = writes
      .then(() => saveReview(review, baseline))
      .then(
        () => {
          if (!closed) onStorageError('');
        },
        () => {
          if (!closed)
            onStorageError('This browser could not save a local copy.');
        },
      );
  }

  async function synchronize() {
    if (busy || closed) return;
    busy = true;
    try {
      let remote = await readShared(shared);
      for (let attempt = 0; attempt < 3 && !closed; attempt++) {
        const previous = current;
        const candidate =
          previous && remote.review
            ? mergeReview(shared?.review ?? initial, previous, remote.review)
            : (previous ?? remote.review);
        if (candidate && !same(candidate, remote.review)) {
          const saved = await writeShared(candidate, remote.revision);
          remote = saved.shared;
          if (saved.conflict) continue;
        }
        if (closed) return;
        const next =
          current && current !== previous && remote.review
            ? mergeReview(previous, current, remote.review)
            : remote.review;
        if (shared !== remote || !same(current, next)) {
          shared = remote;
          if (!same(current, next)) {
            current = next;
            onReview(current);
          }
          cache();
        }
        onStatus(
          !current
            ? 'Waiting for the shared review'
            : same(current, remote.review)
              ? 'Synced'
              : 'Syncing…',
        );
        return;
      }
    } catch {
      if (!closed)
        onStatus(
          current
            ? 'Saved on this device. Retrying sync.'
            : 'Waiting for the shared review',
        );
    } finally {
      busy = false;
    }
  }

  async function start() {
    try {
      const stored = await loadReview();
      if (closed) return;
      shared = stored.shared;
      initial = stored.review && shareLines(stored.review);
      current = initial;
    } catch {
      if (!closed)
        onStorageError('This browser could not open its local copy.');
    }
    if (closed) return;
    await synchronize();
    if (closed) return;
    onReview(current);
    onReady(current);
    polling = setInterval(() => void synchronize(), 2000);
    window.addEventListener('focus', synchronize);
  }

  void start();

  return {
    edit(update: Review | null | ((value: Review | null) => Review | null)) {
      current = typeof update === 'function' ? update(current) : update;
      onReview(current);
      cache();
      onStatus('Syncing…');
      clearTimeout(editTimer);
      editTimer = setTimeout(() => void synchronize(), 350);
    },
    close() {
      closed = true;
      clearTimeout(editTimer);
      clearInterval(polling);
      window.removeEventListener('focus', synchronize);
    },
  };
}
