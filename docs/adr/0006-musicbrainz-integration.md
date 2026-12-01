# ADR‑0006 — MusicBrainz integration, caching and offline mode

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** FR‑017…024, NFR‑060…068, EXT‑001…007, DR‑20…27

## Context

Confirmed external rules (requirements §9.1): ≤ 1 request/s per IP, a meaningful User‑Agent, non‑commercial use is free, no scheduled bulk polling, possible `503` responses. Requirements need offline operation and fixtures for tests.

## Decision

- The catalog module in Core has a **`MetadataProvider` port** with adapters:
  - `MusicBrainzProvider`: httpx, base URL `https://musicbrainz.org/ws/2/`, `fmt=json`. Uses the endpoints release‑group search and lookup (`inc=artist-credits+genres`), artist lookup, and the release‑group browse by artist (`type=album|ep`, `limit=100`).
  - `CoverArtResolver`: builds `https://coverartarchive.org/release-group/{mbid}/front-250|500` URLs. They're stored, not downloaded.
  - `FixtureProvider` (offline): serves the versioned JSON fixtures in `services/core/fixtures/catalog/`. Search runs against the local DB only.
- **Global rate limiter:** a Redis key `mb:slot` acquired with `SET NX PX 1000` (one slot per second across all Django and Celery processes). Callers wait up to 3 s for a slot, otherwise the request runs in degraded mode (DR‑24).
- **Request policy:** connect timeout 2 s / read timeout 5 s. Up to 2 retries on 503/429/timeout with 1 s/2 s ±20 % jitter, honouring `Retry-After`. Total budget 8 s. Circuit breaker (Redis counter) after 5 consecutive failures → open for 60 s.
- **Import flow:** an import is synchronous when a user opens an unstored MBID (US‑013), and runs in one MySQL transaction, upserting by MBID. Refresh is **lazy**: viewing a record older than 30 days enqueues a Celery task deduplicated by the key `mb:refresh:{mbid}`. There's no beat schedule for catalog work (EXT‑005).
- **Search:** local FULLTEXT search, then (in live mode) external search through the cache `mbsearch:{sha1(normalised query)}` (Redis, 24 h). Results are merged by MBID. The `external_status` field is reported.
- **Offline artwork:** generated placeholders (album initials on a colour derived from the MBID). **Cover images aren't committed to the repository** (copyright, A‑05). This changes US‑014 AC5.
- **Configuration:** `CATALOG_MODE=offline|live` (default offline), `MB_USER_AGENT_CONTACT` (required in live mode), `MB_TTL_DAYS=30`.
- **Tests:** adapter tests use **respx** with recorded JSON responses. A pytest network guard blocks real HTTP (NFR‑027).

## Consequences

- Two users opening the same new album at once both wait for the limiter; the upsert keeps one row. Live search for Guests is bounded by the global limiter (AZ‑15).
- The fixtures must be curated once (≈ 200 albums). Recording is a semi‑manual script that runs within the rate limit (≈ 10 minutes of runtime).
