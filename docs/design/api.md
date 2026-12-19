# API

Last reviewed: 2026-12-19
Rests on: [ADR 0003](../adr/0003-api-framework.md)

Base path: `/api/v1`. JSON in, JSON out. Errors are `{ "error": { "code", "message" } }`.

| Method | Path            | Purpose                | Notes                          |
| ------ | --------------- | ---------------------- | ------------------------------ |
| GET    | `/health`       | Liveness               | No dependencies touched        |
| GET    | `/ready`        | Readiness              | Runs `SELECT 1` against the DB |
| GET    | `/api/v1/visits`        | List visits        | Placeholder entity                    |
| POST   | `/api/v1/visits`        | Create one `{ name }`  | Validated; 201 on success             |
| DELETE | `/api/v1/visits/:id`    | Delete one             | 204; 404 when absent; 400 on a bad id |
| GET    | `/api/v1/visits/events` | Server-sent events     | `visits-changed` on connect and after every change |

## Conventions

- Version in the path; breaking changes go to `/api/v2` and get an ADR.
- Validate every request body and query with a schema; never trust the client.
- Types for request/response bodies live in `packages/shared` and are imported by both sides.
