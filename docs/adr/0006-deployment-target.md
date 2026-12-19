# 0006. Deployment target: deferred

status: proposed
date: 2026-12-19
deciders: project owner
supersedes:
superseded-by:

## Context

The prototype should be deployable without a rewrite. The API is packaged as a single
container that reads configuration from the environment, exposes health endpoints and runs
migrations as a one-shot command, so the target decides cost, operations burden and how
much infrastructure-as-code is needed.

## Options considered

1. **Railway** – deploy from the repo with a small `railway.json`; managed Postgres; minimal IaC; least control.
2. **AWS (ECS Fargate + RDS via CDK or Terraform)** – full control and a path to anything; more IaC and more to operate.
3. **Defer** – keep the contract, decide when there is a user.

## Decision

Deferred. Keep the deployment contract (container, env config, health endpoints, one-shot migrations) and decide when the first external user appears. Record the choice by superseding this ADR.

## Consequences

- Good: no premature lock-in. Accepted cost: no public environment yet; the decision is still owed.
- Whatever the target, `infra/` holds its definition and `/proto-deploy` can generate the starting point.
