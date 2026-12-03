import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { createHmac } from 'node:crypto';
import { POST } from './route';

const secret = 'webhook-test-secret';
const realFetch = globalThis.fetch;
let calls: { method: string; url: string; body: unknown }[];

const ticket = (id: string, href: string) => ({
  id,
  properties: { PR: { rich_text: [{ href }] } },
});

const deliver = (
  payload: unknown,
  { event = 'pull_request', key = secret, signature = '' } = {},
) => {
  const body = JSON.stringify(payload);
  return POST(
    new Request('http://localhost:3000/api/github/webhook', {
      method: 'POST',
      headers: {
        'x-github-event': event,
        'x-hub-signature-256':
          signature ||
          `sha256=${createHmac('sha256', key).update(body).digest('hex')}`,
      },
      body,
    }),
  );
};

const merged = (url: string) => ({
  action: 'closed',
  pull_request: { merged: true, html_url: url },
});

describe('github webhook route', () => {
  beforeEach(() => {
    process.env.GITHUB_WEBHOOK_SECRET = secret;
    process.env.NOTION_API_KEY = 'notion-test-key';
    process.env.NOTION_DB_ID = 'tickets-db';
    calls = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({
        method: String(init.method),
        url,
        body: JSON.parse(String(init.body)),
      });
      return Response.json({
        results: [
          ticket('home', 'https://github.com/chev0004/Polycord/pull/468'),
          ticket('bot', 'https://github.com/chev0004/Polycord-Bot/pull/468'),
          ticket('other', 'https://github.com/chev0004/Polycord/pull/46'),
        ],
      });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.GITHUB_WEBHOOK_SECRET;
    delete process.env.NOTION_API_KEY;
    delete process.env.NOTION_DB_ID;
  });

  it('marks only the ticket linked to the merged pull request Done', async () => {
    const response = await deliver(
      merged('https://github.com/chev0004/polycord-bot/pull/468'),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ done: 1 });
    expect(calls.map(({ method, url }) => `${method} ${url}`)).toEqual([
      'POST https://api.notion.com/v1/databases/tickets-db/query',
      'PATCH https://api.notion.com/v1/pages/bot',
    ]);
    expect(calls[1].body).toEqual({
      properties: { Status: { status: { name: 'Done' } } },
    });
  });

  it('ignores closed but unmerged pull requests and other events', async () => {
    for (const [payload, event] of [
      [{ action: 'closed', pull_request: { merged: false } }, 'pull_request'],
      [{ action: 'opened', pull_request: { merged: false } }, 'pull_request'],
      [{ zen: 'Keep it logically awesome.' }, 'ping'],
    ] as const) {
      expect((await deliver(payload, { event })).status).toBe(204);
    }
    expect(calls).toEqual([]);
  });

  it('rejects a missing or wrong signature without calling Notion', async () => {
    const payload = merged('https://github.com/chev0004/Polycord/pull/468');
    for (const options of [
      { key: 'wrong-secret' },
      { signature: 'sha256=' },
      { signature: 'sha1=abc' },
    ]) {
      expect((await deliver(payload, options)).status).toBe(401);
    }
    expect(calls).toEqual([]);
  });

  it('is not served when no secret is configured', async () => {
    delete process.env.GITHUB_WEBHOOK_SECRET;

    expect(
      (await deliver(merged('https://github.com/chev0004/Polycord/pull/468')))
        .status,
    ).toBe(404);
    expect(calls).toEqual([]);
  });
});
