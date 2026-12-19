// Framework-free business logic. Routes call this; tests can call it directly.
import type { CreateVisitRequest, Visit } from '@field-visits/shared';
import { and, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { visits } from '../db/schema.js';

export const createVisitSchema = z.object({
  name: z.string().trim().min(1).max(200),
}) satisfies z.ZodType<CreateVisitRequest>;

export const visitIdSchema = z.object({ id: z.coerce.number().int().positive() });

function toVisit(row: typeof visits.$inferSelect): Visit {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    checkedInAt: row.checkedInAt?.toISOString() ?? null,
    checkedOutAt: row.checkedOutAt?.toISOString() ?? null,
  };
}

export type CheckResult =
  { status: 'ok'; visit: Visit } | { status: 'conflict' } | { status: 'not_found' };

export function visitsService(db: Db) {
  async function whyNot(id: number): Promise<CheckResult> {
    const [row] = await db.select({ id: visits.id }).from(visits).where(eq(visits.id, id));
    return row ? { status: 'conflict' } : { status: 'not_found' };
  }

  return {
    async list(): Promise<Visit[]> {
      const rows = await db.select().from(visits).orderBy(desc(visits.createdAt)).limit(100);
      return rows.map(toVisit);
    },
    async create(input: CreateVisitRequest): Promise<Visit> {
      const data = createVisitSchema.parse(input);
      const [row] = await db.insert(visits).values(data).returning();
      if (!row) throw new Error('Insert returned no row');
      return toVisit(row);
    },
    /**
     * Checks a visit in. 'conflict' when it is already checked in, 'not_found' for an unknown id.
     * The state test lives in the UPDATE's WHERE, so two racing requests cannot both win.
     */
    async checkIn(id: number): Promise<CheckResult> {
      const [row] = await db
        .update(visits)
        .set({ checkedInAt: sql`now()`, checkedOutAt: null })
        .where(
          and(
            eq(visits.id, id),
            sql`(${visits.checkedInAt} is null or ${visits.checkedOutAt} is not null)`,
          ),
        )
        .returning();
      return row ? { status: 'ok', visit: toVisit(row) } : whyNot(id);
    },
    /** Checks a visit out. 'conflict' when it is not currently checked in. */
    async checkOut(id: number): Promise<CheckResult> {
      const [row] = await db
        .update(visits)
        .set({ checkedOutAt: sql`now()` })
        .where(and(eq(visits.id, id), isNotNull(visits.checkedInAt), isNull(visits.checkedOutAt)))
        .returning();
      return row ? { status: 'ok', visit: toVisit(row) } : whyNot(id);
    },
    /** Returns false when no row has that id. */
    async remove(id: number): Promise<boolean> {
      const rows = await db.delete(visits).where(eq(visits.id, id)).returning({ id: visits.id });
      return rows.length > 0;
    },
  };
}
