# Data model

Last reviewed: 2026-12-19
Rests on: [ADR 0004](../adr/0004-postgres-with-drizzle.md)

Source of truth: `apps/api/src/db/schema.ts`. Migrations: `apps/api/drizzle/`.

```mermaid
erDiagram
  visits {
    serial id PK
    text name
    timestamptz created_at
  }
```

`visits` is a placeholder entity showing the full path (schema, migration, service, route,
shared type, UI). Replace it with the first real domain object and update this diagram in
the same change.

## Conventions

- Table and column names: `snake_case`; TypeScript properties: `camelCase` (Drizzle maps them).
- Every table gets `id`, `created_at`; add `updated_at` when rows are mutable.
- Never edit a committed migration; generate a new one.
