import { NextResponse } from 'next/server';
import { scopedRoute } from '@/db/client';
import { readDefaultTags } from '@/db/defaultTags';

export const GET = scopedRoute(async () =>
  NextResponse.json(await readDefaultTags(), {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30' },
  }),
);
