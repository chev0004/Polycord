import { afterEach, expect, test } from 'bun:test';
import {
  dayFilterKey,
  loadDayCounts,
  peekDayCounts,
  peekFreshDayCounts,
  staleDayCounts,
} from './adminCache';

const realFetch = globalThis.fetch;
const month = new Date(2026, 0, 1);

afterEach(() => {
  globalThis.fetch = realFetch;
});

test('caches calendar counts separately for each report tab and reason', async () => {
  const pending = dayFilterKey({ status: 'pending', reason: 'spam' });
  const resolved = dayFilterKey({ reason: 'spam', status: 'resolved' });
  const cleared = dayFilterKey({ status: 'pending', reason: '' });
  expect(cleared).toBe(dayFilterKey({ status: 'pending' }));

  globalThis.fetch = ((url: string) => {
    const query = new URL(url, 'http://localhost').searchParams;
    const total =
      query.get('status') === 'resolved' ? 0 : query.has('reason') ? 2 : 4;
    return Promise.resolve(
      Response.json({ days: total ? { '2026-01-05': total } : {} }),
    );
  }) as unknown as typeof fetch;

  const results = await Promise.all([
    loadDayCounts('reports', month, pending),
    loadDayCounts('reports', month, resolved),
    loadDayCounts('reports', month, cleared),
  ]);
  expect(results).toEqual([{ '2026-01-05': 2 }, {}, { '2026-01-05': 4 }]);
  expect(peekDayCounts('reports', month, pending)).toEqual(results[0]);
  expect(peekDayCounts('reports', month, resolved)).toEqual(results[1]);
  expect(peekDayCounts('reports', month, cleared)).toEqual(results[2]);
});

test('stale day counts are peekable but not fresh', async () => {
  globalThis.fetch = (() =>
    Promise.resolve(
      Response.json({ days: { '2026-01-05': 0 } }),
    )) as unknown as typeof fetch;
  await loadDayCounts('log', month);
  expect(peekFreshDayCounts('log', month)).toEqual({
    '2026-01-05': 0,
  });
  staleDayCounts();
  expect(peekFreshDayCounts('log', month)).toBeUndefined();
  expect(peekDayCounts('log', month)).toEqual({ '2026-01-05': 0 });
});
