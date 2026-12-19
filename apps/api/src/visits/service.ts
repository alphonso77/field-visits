// Framework-free business logic. Routes call this; tests can call it directly.
import type { CreateVisitRequest, Visit } from '@field-visits/shared';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { visits } from '../db/schema.js';

export const createVisitSchema = z.object({
  name: z.string().trim().min(1).max(200),
}) satisfies z.ZodType<CreateVisitRequest>;

export const visitIdSchema = z.object({ id: z.coerce.number().int().positive() });

function toVisit(row: typeof visits.$inferSelect): Visit {
  return { id: row.id, name: row.name, createdAt: row.createdAt.toISOString() };
}

export function visitsService(db: Db) {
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
    /** Returns false when no row has that id. */
    async remove(id: number): Promise<boolean> {
      const rows = await db.delete(visits).where(eq(visits.id, id)).returning({ id: visits.id });
      return rows.length > 0;
    },
  };
}
