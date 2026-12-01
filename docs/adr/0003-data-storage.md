# ADR‑0003 — Database per service

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** ADR‑0001, NFR‑023, NFR‑080, `database-design.md`

## Context

Confirmed facts: the description assigns PostgreSQL to User Management, MySQL to Musicbox, MongoDB to Notifications, and Redis to both User Management and Musicbox. Microservices need data ownership per service. The legacy problems were orphaned data, no foreign keys across services, the Bitnami Mongo image, and replica‑set transactions shared between threads (LEGACY §2.3, §6.2).

## Options

1. Keep the polyglot set as described.
2. Use PostgreSQL for everything (one engine, separate databases).
3. Use one shared database (not acceptable for microservices: it defeats ownership).

## Decision

**Option 1, with corrections.**

| Store | Owner | Version | Use |
|---|---|---|---|
| PostgreSQL | Identity | 17.x | Accounts, refresh‑token families, user moderation log, outbox |
| MySQL | Core | **8.4 LTS** | All music and social content, user projection, activity log, outbox/inbox. InnoDB, utf8mb4, `CHECK` constraints, FULLTEXT (ngram) for album search |
| MongoDB | Notification | 8.0 (official `mongo` image, single node, **no multi‑document transactions needed**) | Notifications (document per notification), processed‑event ids (TTL index), user snapshot projection and content visibility/deletion markers (ADR-0010) |
| Redis | Shared infrastructure, **separate logical DBs and key prefixes per owner** | 7.4 / 8.x (or the Valkey drop‑in) | db0 auth state (written by Identity, read by everyone, ADR‑0005); db1 Celery broker/results (Core); db2 cache + MusicBrainz rate limiter (Core); db3 login rate limiting (Identity) |

Rules:

- Each service accesses **only its own** database. Cross‑service data arrives through events (ADR‑0004) and is stored as **projections** the service owns.
- Inside a service, every relationship is a foreign key and every uniqueness rule is a constraint (NFR‑080 applies *per service*).
- Mongo collections use unique indexes for idempotency instead of transactions.
- Shared Redis is a deliberate, documented exception. It holds *ephemeral security state* that must be visible everywhere within the same request (NFR‑032). Only Identity writes `auth:*` keys.

## Consequences

- Five datastore containers. That's accepted, because it's the described design and a polyglot‑persistence discussion point. NFR‑007 was changed accordingly (requirements v0.2).
- PostgreSQL‑only would save one engine's worth of learning and tooling, but it isn't a "really meaningful" benefit, so the description is kept.
