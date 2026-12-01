# Architecture Decision Records — Musicbox 2.0

Format: context → options → decision → consequences. **Status values:** *Proposed* (recommended by Phase 3, waiting for author/supervisor approval) · *Accepted* · *Superseded*.

*Status note (2026-12-01):* ADR‑0001…0009 are implemented in the code but keep the status *Proposed*, because no author or supervisor acceptance is recorded. Changing them to *Accepted* is the author's decision.

Each ADR separates **confirmed facts** (taken from `Praca dyplomowa.docx`, `LEGACY.md` or the Phase 2 documents) from **assumptions**.

| ADR | Title | Status | Needs supervisor? |
|---|---|---|---|
| [0001](0001-architecture-style.md) | Three coarse‑grained microservices (not a modular monolith) | Proposed | No, the title is preserved. Yes, if the fallback in §6 is used |
| [0002](0002-technology-stack.md) | Technology stack per service and frontend | Proposed | Inform only (versions and library swaps) |
| [0003](0003-data-storage.md) | Database per service: PostgreSQL, MySQL, MongoDB + shared Redis | Proposed | No (matches the submitted description) |
| [0004](0004-communication.md) | REST through a gateway, events over RabbitMQ with outbox/inbox | Proposed | No |
| [0005](0005-authentication-authorization.md) | JWT (EdDSA), refresh rotation, Redis revocation, RBAC | Proposed | Inform only (asymmetric keys replace the shared secret) |
| [0006](0006-musicbrainz-integration.md) | MusicBrainz adapter, caching and offline mode | Proposed | No |
| [0007](0007-feed-construction.md) | Activity table + keyset pagination for the unified feed | Proposed | No |
| [0008](0008-local-deployment.md) | One Compose project, gateway, dev/prod stages | Proposed | No |
| [0009](0009-legacy-code-policy.md) | Legacy code: no copying until authorization; behaviour‑preserving reimplementation | Proposed | Depends on OQ‑01 |
| [0010](0010-erasure-and-event-replay.md) | Durable deletion guards, outbox anonymization and historical replay | Implemented | No architecture change; retention/evaluation limits remain |
