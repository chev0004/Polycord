import { NextResponse } from 'next/server';
import { scopedRoute } from '@/db/client';
import { listAllTags, suggestTags } from '@/db/discovery';
import { getActiveUser } from '@/lib/auth';
import { entitlementLimit } from '@/lib/entitlements';

const MAX_QUERY_LENGTH = 20;

export const GET = scopedRoute(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const all = searchParams.get('all') === '1';
  const currentUser = await getActiveUser();
  if (!all && !currentUser)
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const tags =
    currentUser && !all
      ? await suggestTags(
          currentUser.accountId,
          (searchParams.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
          searchParams
            .getAll('exclude')
            .slice(0, entitlementLimit('profile.tags', true)),
        )
      : await listAllTags(currentUser?.accountId);
  return NextResponse.json(
    { tags },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
});
