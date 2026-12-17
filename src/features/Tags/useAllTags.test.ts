import {
  afterEach,
  beforeEach,
  expect,
  type Mock,
  spyOn,
  test,
} from 'bun:test';
import { blockProfileRequest } from '@/features/Discovery/safetyRequests';
import { invalidateAllTags, prefetchAllTags } from './useAllTags';

const interest = { tag: 'Photography', count: 1 };
let fetchMock: Mock<typeof fetch>;

beforeEach(() => {
  fetchMock = spyOn(globalThis, 'fetch');
});

afterEach(() => {
  invalidateAllTags();
  fetchMock.mockRestore();
});

test('refreshes tag counts after blocking and unblocking a profile', async () => {
  let blocked = false;
  fetchMock.mockImplementation(
    Object.assign(
      async (...[input, init]: Parameters<typeof fetch>) => {
        if (input === '/api/block') {
          blocked = init?.method === 'POST';
          return new Response(null, { status: 204 });
        }
        return Response.json({ tags: blocked ? [] : [interest] });
      },
      { preconnect: globalThis.fetch.preconnect },
    ),
  );

  expect(await prefetchAllTags()).toEqual([interest]);
  await blockProfileRequest('sample-profile', true);
  expect(await prefetchAllTags()).toEqual([]);
  await blockProfileRequest('sample-profile', false);
  expect(await prefetchAllTags()).toEqual([interest]);
});

test('ignores an in-flight catalog response after invalidation', async () => {
  const stale = Promise.withResolvers<Response>();
  const fresh = Promise.withResolvers<Response>();
  fetchMock
    .mockReturnValueOnce(stale.promise)
    .mockReturnValueOnce(fresh.promise);

  const before = prefetchAllTags();
  invalidateAllTags();
  const after = prefetchAllTags();
  stale.resolve(Response.json({ tags: [interest] }));
  await before;
  expect(prefetchAllTags()).toBe(after);

  fresh.resolve(Response.json({ tags: [] }));
  expect(await after).toEqual([]);
  expect(await prefetchAllTags()).toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
