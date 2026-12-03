import { rename, writeFile } from 'node:fs/promises';
import type { Review, SharedReview } from './review-state';

const headers = { 'cache-control': 'no-store' };
const empty: SharedReview = { revision: 0, review: null };

function isReview(value: unknown): value is Review {
  const review = value as Partial<Review> | null;
  return Boolean(
    review &&
      (review.base === 'now' || review.base === 'develop') &&
      Array.isArray(review.inventory?.issues) &&
      Array.isArray(review.inventory.rules) &&
      Array.isArray(review.inventory.notes) &&
      review.inventory.bases &&
      ['develop', 'now'].every((base) => {
        const snapshot = review.per?.[base as Review['base']];
        return (
          snapshot?.picks &&
          snapshot.terms &&
          snapshot.checks &&
          typeof snapshot.section === 'string'
        );
      }),
  );
}

export function sharedReviewFile(path: string) {
  async function read(): Promise<SharedReview> {
    const file = Bun.file(path);
    return (await file.exists()) ? file.json() : empty;
  }
  let saving = Promise.resolve();

  return async function reviewSync(request: Request) {
    if (request.headers.get('sec-fetch-site') === 'cross-site')
      return new Response(null, { status: 403 });
    if (request.method === 'GET') {
      const saved = await read();
      return request.headers.get('if-none-match') === `"${saved.revision}"`
        ? new Response(null, { status: 304, headers })
        : Response.json(saved, { headers });
    }
    if (request.method !== 'PUT') return new Response(null, { status: 405 });
    const origin = request.headers.get('origin');
    if (
      request.headers.get('sec-fetch-site') !== 'same-origin' &&
      origin !== new URL(request.url).origin
    )
      return new Response(null, { status: 403 });
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      return new Response(null, { status: 415 });

    const raw = await request.text();
    if (raw.length > 4_000_000) return new Response(null, { status: 413 });
    let review: unknown;
    try {
      review = JSON.parse(raw);
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!isReview(review)) return new Response(null, { status: 400 });
    const previous = request.headers.get('if-match');
    const change = saving.then(async () => {
      const current = await read();
      if (previous !== `"${current.revision}"`)
        return Response.json(current, { status: 409, headers });
      const saved = { revision: current.revision + 1, review };
      const staged = `${path}.tmp`;
      await writeFile(staged, JSON.stringify(saved));
      await rename(staged, path);
      return Response.json(saved, { headers });
    });
    saving = change.then(
      () => undefined,
      () => undefined,
    );
    return change;
  };
}
