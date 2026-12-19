# Architecture Decision Records

One file per decision, numbered, never edited after acceptance except to change its
status (e.g. to `superseded by 0012`). History is the git log plus the status chain.
Create one with `make adr title="..."`. This index is generated: `npm run adr index`.

| # | Title | Status | Date |
| - | ----- | ------ | ---- |
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | accepted | 2026-12-19 |
| [0002](0002-npm-workspaces-monorepo.md) | One repository with npm workspaces | accepted | 2026-12-19 |
| [0003](0003-api-framework.md) | API framework: Fastify | accepted | 2026-12-19 |
| [0004](0004-postgres-with-drizzle.md) | Postgres with Drizzle ORM and SQL migrations | accepted | 2026-12-19 |
| [0005](0005-local-runtime.md) | Local development runtime: host (system Node, Postgres in Docker) as the primary path | accepted | 2026-12-19 |
| [0006](0006-deployment-target.md) | Deployment target: deferred | proposed | 2026-12-19 |
| [0007](0007-mobile-client-expo-with-expo-go.md) | Mobile client: Expo, run in Expo Go | accepted | 2026-12-19 |
| [0008](0008-live-updates-with-server-sent-events.md) | Live updates with server-sent events | accepted | 2026-12-19 |
