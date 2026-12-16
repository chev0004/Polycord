import postgres from 'postgres';
import { planTagConversion } from '../src/lib/convertDefaultTags';

const apply = process.argv.includes('--apply');
const sql = postgres(process.env.DATABASE_URL as string, {
  prepare: false,
  max: 1,
});

const rows = await sql<{ id: string; tags: string[] }[]>`
  select id, tags from profiles where cardinality(tags) > 0`;
const { scanned, updates, removed, conversions } = planTagConversion(rows);

console.log(`profiles with tags: ${scanned}`);
console.log(`profiles to change: ${updates.length}`);
console.log(`tags freed by merging spellings: ${removed}`);
for (const { mapping, profiles } of conversions)
  console.log(`${profiles}\t${mapping}`);

if (!apply) {
  console.log('dry run, nothing changed. Pass --apply to write.');
} else {
  const changed = await sql.begin(async (tx) => {
    let count = 0;
    for (const { id, tags, previous } of updates) {
      const result = await tx`
        update profiles set tags = ${tx.array(tags)}
        where id = ${id} and tags = ${tx.array(previous)}`;
      count += result.count;
    }
    return count;
  });
  console.log(`updated ${changed} profiles`);
  if (changed < updates.length)
    console.log(
      `${updates.length - changed} changed during the run, rerun to catch them`,
    );
}

await sql.end();
