# 0005. Local development runtime: host (system Node, Postgres in Docker) as the primary path

status: accepted
date: 2026-12-19
deciders: project owner
supersedes:
superseded-by:

## Context

The project supports two ways to run locally: on the host with system Node and a
Postgres container, or fully in Docker. Supporting both is a maintenance cost, so one has
to be primary (documented first, tested first) and the other an escape hatch.

## Options considered

1. **Host runtime** – fastest feedback loop, native debugger, uses the Node you already manage with nvm; Postgres still comes from Docker so it matches production.
2. **Docker runtime** – one command, identical environment for everyone, but slower rebuilds and more friction for debugging.

## Decision

Host runtime is primary: `make dev` runs API and web with the system Node (pinned via `.nvmrc`), while Postgres runs in Docker via `make db-up`. Docker runtime remains available via `make dev-docker` for parity checks.

## Consequences

- Good: sub-second reloads, native debugger attach, no image rebuilds.
- Accepted cost: contributors need nvm and Node installed; small risk of host/prod drift (mitigated by CI running in a container).
- Both paths share the same `compose.yaml`, `.env.example` and Makefile targets, so the secondary path stays cheap to keep working.
