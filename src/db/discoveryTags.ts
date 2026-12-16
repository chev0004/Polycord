import { sql } from 'drizzle-orm';
import { getSpellingIds } from '@/lib/defaultTags';
import { activeTagsSql } from './profiles';

export const discoveryTagsSql = () =>
  sql`array(select distinct coalesce(
    ${JSON.stringify(Object.fromEntries(getSpellingIds()))}::jsonb ->> lower(btrim(normalize(raw_tag, NFKC))), raw_tag
  ) from unnest(${activeTagsSql()}) as raw_tag)`;
