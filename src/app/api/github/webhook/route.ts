import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

type TicketPage = {
  id: string;
  properties: { PR: { rich_text: { href: string | null }[] } };
};

const prKey = (url: string) => url.toLowerCase().split('/').slice(-4).join('/');

const signed = (secret: string, body: string, signature: string | null) => {
  const expected = Buffer.from(
    `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`,
  );
  const given = Buffer.from(signature ?? '');
  return given.length === expected.length && timingSafeEqual(given, expected);
};

const notion = async (
  method: 'POST' | 'PATCH',
  path: string,
  body: unknown,
) => {
  const response = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.NOTION_API_KEY}`,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(`Notion ${method} ${path} failed (${response.status})`);
  return response.json();
};

export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 404 });
  const body = await request.text();
  if (!signed(secret, body, request.headers.get('x-hub-signature-256')))
    return new Response(null, { status: 401 });

  const { action, pull_request: pull } = JSON.parse(body);
  if (
    request.headers.get('x-github-event') !== 'pull_request' ||
    action !== 'closed' ||
    !pull?.merged
  )
    return new Response(null, { status: 204 });

  const key = prKey(pull.html_url);
  const { results }: { results: TicketPage[] } = await notion(
    'POST',
    `/databases/${process.env.NOTION_DB_ID}/query`,
    {
      filter: {
        and: [
          { property: 'PR', rich_text: { is_not_empty: true } },
          { property: 'Status', status: { does_not_equal: 'Done' } },
          { property: 'Status', status: { does_not_equal: 'Aborted' } },
        ],
      },
      page_size: 100,
    },
  );
  const tickets = results.filter((page) =>
    page.properties.PR.rich_text.some(
      ({ href }) => href && prKey(href) === key,
    ),
  );
  await Promise.all(
    tickets.map((page) =>
      notion('PATCH', `/pages/${page.id}`, {
        properties: { Status: { status: { name: 'Done' } } },
      }),
    ),
  );
  return NextResponse.json({ done: tickets.length });
}
