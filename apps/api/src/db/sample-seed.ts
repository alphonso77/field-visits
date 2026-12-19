// Sample data for demos and local development: `make sample-seed` or `npm run sample-seed`.
// Safe to re-run: it replaces the sample vendors by name and leaves every other row alone.
// A running API is not notified (the seed is a separate process), so reload open clients.

import { inArray } from 'drizzle-orm';
import { loadConfig } from '../config.js';
import { createDb } from './client.js';
import { MINUTE, SAMPLE } from './sample-data.js';
import { visits } from './schema.js';

const config = loadConfig();
const { db, close } = createDb(config.DATABASE_URL);
try {
  const now = Date.now();
  const ago = (min: number) => new Date(now - min * MINUTE);
  await db.transaction(async (tx) => {
    await tx.delete(visits).where(
      inArray(
        visits.name,
        SAMPLE.map((s) => s.name),
      ),
    );
    await tx.insert(visits).values(
      SAMPLE.map((s) => ({
        name: s.name,
        createdAt: ago(s.createdMinAgo),
        checkedInAt: ago(s.checkedInMinAgo),
        checkedOutAt: null,
      })),
    );
  });
  console.log(`Seeded ${SAMPLE.length} sample vendors (all checked in)`);
} finally {
  await close();
}
