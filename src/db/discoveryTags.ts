import { sql } from 'drizzle-orm';
import { defaultTagIdsBySpelling } from '@/lib/defaultTags';
import { activeTagsSql } from './profiles';

const idsBySpelling = JSON.stringify(
  Object.fromEntries(defaultTagIdsBySpelling),
);

export const discoveryTagsSql = () =>
  sql`array(select distinct coalesce(
    ${idsBySpelling}::jsonb ->> lower(btrim(normalize(raw_tag, NFKC))), raw_tag
  ) from unnest(${activeTagsSql()}) as raw_tag)`;
