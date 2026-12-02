# ADR‑0004 — Communication: REST via a gateway, events over RabbitMQ

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** ADR‑0001, ADR‑0003, `api-design.md` §6, `diagrams/09-event-topology.mmd`

## Context

Confirmed facts: the description says services communicate asynchronously through RabbitMQ. Synchronous HTTP calls inside requests, queue‑name mismatches, undeclared queues and commit‑before‑send are the typical causes of message loss and coupling, and the design must rule them out.

## Decision

1. **Client → services:** the browser talks only to the **Nginx gateway** (one origin: `http://localhost:8080`). The gateway routes by path prefix (`architecture.md` §4). There's no BFF and no aggregation in the gateway.
2. **Service → service:** **no synchronous calls at request time.** The only synchronous interaction is fetching the Identity **JWKS** (public keys), which is cached and fetched on start‑up or on an unknown `kid`.
3. **Events:** one durable **topic exchange** `musicbox.events`. Each consumer has its own **quorum queue** bound with routing keys, and the consumer declares its queue at start‑up. Producers publish only to the exchange, with publisher confirms and `mandatory=true` (an unroutable message is logged as an error).
4. **Reliability:**
   - **Transactional outbox** in each producer. The event row is written in the same DB transaction as the change. A relay publishes it and marks it as published (Core: a Celery task triggered by `on_commit` plus a beat sweep every 5 s; Identity: an asyncio task in the FastAPI lifespan polling every 1 s).
   - **At‑least‑once delivery + idempotent consumers** (an inbox table or a unique index on `event_id`).
   - **Retries:** a quorum queue `x-delivery-limit=5`, then a dead‑letter exchange `musicbox.dlx` → a `*.dlq` parking queue, inspected via the management UI. Poison messages never block a queue.
   - Ordering isn't guaranteed. Consumers use `occurred_at`/`version` per aggregate to ignore stale updates (for example `user.profile_updated` carries the profile `version`).
5. **Contracts:** an event envelope + Pydantic payload models in `musicbox-common.events`, with a version suffix in `type` (e.g. `core.like.created.v1`). JSON Schemas are exported to `contracts/` and checked by consumer contract tests.

## Implementation addendum (2026-11-26)

Core exposes an explicit, dry-run-first `replay_events` command for retained published interaction/content events. It does not recover acknowledged messages from RabbitMQ. New replay IDs are deterministic UUIDv5 values per original event and label; original events remain UUIDv7. Ordering is not guaranteed and consumers must tolerate duplicates. Deleted user/content guards survive deduplication-cache expiry. See ADR-0010 for rollout, retention and privacy limitations.

## Consequences

- Eventual consistency at three seams: user data → Core/Notification; content events → Notification; account deletion → Core cleanup. Delay targets: NFR‑081, NFR‑082 (`architecture.md` §4.3).
- If RabbitMQ or Notification is down, users can still act. Events wait in the outbox or queue and are delivered later (an evaluation scenario).
- Each service can be tested on its own with fake events.
