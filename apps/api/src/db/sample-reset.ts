// Removes sample data: `make sample-reset` / `npm run sample-reset`.
//   (default)  deletes only the vendors that sample-seed creates, by name.
//   --all      deletes every row in `visits` (local test data too). Refused when
//              NODE_ENV=production. Migrations and the schema are untouched.
// A running API is not notified (separate process), so reload open clients.

import { inArray, sql } from 'drizzle-orm';
import { loadConfig } from '../config.js';
import { createDb } from './client.js';
import { SAMPLE } from './sample-data.js';
import { visits } from './schema.js';

const all = process.argv.includes('--all');
if (all && process.env.NODE_ENV === 'production') {
  console.error('Refusing --all when NODE_ENV=production');
  process.exit(1);
}

const config = loadConfig();
const { db, close } = createDb(config.DATABASE_URL);
try {
  const removed = all
    ? await db.delete(visits).returning({ id: visits.id })
    : await db
        .delete(visits)
        .where(
          inArray(
            visits.name,
            SAMPLE.map((s) => s.name),
          ),
        )
        .returning({ id: visits.id });
  console.log(`Removed ${removed.length} ${all ? 'visit rows (all)' : 'sample vendor rows'}`);
  if (all) await db.execute(sql`alter sequence visits_id_seq restart with 1`);
} finally {
  await close();
}
