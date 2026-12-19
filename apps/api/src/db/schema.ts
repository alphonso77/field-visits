import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Placeholder entity. Replace with the first real domain object; keep the conventions
// (snake_case columns, id + created_at on every table). See docs/design/data-model.md.
export const visits = pgTable('visits', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  // Checked in = checkedInAt set and checkedOutAt null. A new check-in clears checkedOutAt.
  checkedInAt: timestamp('checked_in_at', { withTimezone: true }),
  checkedOutAt: timestamp('checked_out_at', { withTimezone: true }),
});
