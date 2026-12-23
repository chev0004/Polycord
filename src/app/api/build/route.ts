import { NextResponse } from 'next/server';

export const dynamic = 'force-static';

export const GET = () =>
  NextResponse.json({ buildId: process.env.NEXT_PUBLIC_BUILD_ID });
