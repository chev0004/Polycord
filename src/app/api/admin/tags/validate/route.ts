import { NextResponse } from 'next/server';
import { scopedRoute } from '@/db/client';
import { validateStoredCuration } from '@/db/tagCuration';
import { authorizeOwner } from '@/lib/admin';
import { curationSchema } from '@/lib/tagCuration';

export const POST = scopedRoute(async (request: Request) => {
  const { error } = await authorizeOwner(request);
  if (error) return error;
  const body = curationSchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { errors: [{ code: 'format', message: body.error.issues[0]?.message }] },
      { status: 400 },
    );
  const errors = await validateStoredCuration(body.data);
  if (!errors)
    return NextResponse.json(
      { errors: [{ code: 'snapshot' }] },
      { status: 404 },
    );
  return NextResponse.json({ errors }, { status: errors.length ? 422 : 200 });
});
