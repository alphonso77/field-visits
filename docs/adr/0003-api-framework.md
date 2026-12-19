# 0003. API framework: Fastify

status: accepted
date: 2026-12-19
deciders: project owner
supersedes:
superseded-by:

## Context

The API needs a Node HTTP framework that is well known, maintained, and does not fight a
later move to a larger system.

## Options considered

1. **Express** – the most widely known; huge middleware ecosystem; minimal built-in structure, no native schema validation.
2. **Fastify** – schema-first, faster, built-in logging (pino) and plugin encapsulation; smaller hiring pool.
3. **NestJS** – full framework with DI; more structure than a prototype needs.

## Decision

Fastify. Schema-based validation and built-in structured logging match the security and observability baseline this prototype wants from day one, and the plugin model keeps modules encapsulated as the API grows.

## Consequences

- Good: fast; validation, logging and request ids come built in; encapsulated plugins.
- Accepted cost: fewer engineers know it; some Express middleware needs a wrapper.
- The business logic lives in framework-free modules (`apps/api/src/visits/service.ts`), so swapping frameworks later touches only `app.ts`.
