import { NextResponse } from 'next/server';
import { scopedRoute } from '@/db/client';
import { exportTags } from '@/db/tagCuration';
import { authorizeOwner } from '@/lib/admin';

export const POST = scopedRoute(async (request: Request) => {
  const { error } = await authorizeOwner(request);
  if (error) return error;
  return NextResponse.json(await exportTags());
});
