// Sample data for demos and local development: `make sample-seed` or `npm run sample-seed`.
// Safe to re-run: it replaces the sample vendors by name and leaves every other row alone.
// A running API is not notified (the seed is a separate process), so reload open clients.

import { inArray } from 'drizzle-orm';
import { loadConfig } from '../config.js';
import { createDb } from './client.js';
import { visits } from './schema.js';

const MINUTE = 60_000;

// createdMinAgo / checkedInMinAgo: minutes before the seed runs. All sample vendors are checked in.
const SAMPLE = [
  { name: 'Jimmy Johnson', createdMinAgo: 70, checkedInMinAgo: 55 },
  { name: 'Michael Irving', createdMinAgo: 65, checkedInMinAgo: 50 },
  { name: 'Troy Aikman', createdMinAgo: 60, checkedInMinAgo: 50 },
  { name: 'Val Kilmer', createdMinAgo: 66, checkedInMinAgo: 49 },
];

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
