# ADR‑0005 — Authentication, token revocation and RBAC

**Status:** Proposed · **Date:** 2026‑10‑18 · **Related:** NFR‑030…033, DR‑06, PD‑04, `permission-matrix.md`, `architecture.md` §5

## Context

Confirmed facts: the description promises JWT with refresh and revocation, "revocation by JTI stored in Redis", and a shared `JWT_SECRET_KEY`. A refresh token must never be accepted as an access token, and revocation and blocking must take effect immediately. The requirements demand a zero stale window after block, delete or role change (NFR‑032).

## Decision

- **Issuer:** only Identity issues tokens. **Signing: EdDSA (Ed25519)** with a `kid` header. Identity generates the key pair on first start into its private volume, and serves the public key at internal `GET /.well-known/jwks.json`. Core and Notification **verify only**; they can't mint tokens. This replaces the shared secret (an improvement that keeps the commitment).
- **Access token** (15 min): `iss`, `aud=musicbox`, `sub` (user UUID), `username`, `role`, `typ=access`, `jti`, `iat`, `exp`. Kept **in memory** in the SPA.
- **Refresh token** (7 days): an opaque random value (not a JWT). It's stored **hashed** in PostgreSQL with `family_id`, `expires_at`, `revoked_at` and `replaced_by`. Delivered as an `HttpOnly; Secure (except localhost); SameSite=Strict; Path=/api/v1/auth` cookie. Rotation happens on every refresh. **Reuse of a rotated token revokes the whole family** (US‑003 AC2).
- **CSRF:** a single origin plus `SameSite=Strict`, plus refresh/logout require the header `X-CSRF: 1` (a custom header can't be sent cross‑site without CORS approval). CORS is disabled (same origin).
- **Revocation and request‑time checks (shared library, every service, every request):**
  1. Verify signature, `aud`, `exp`, and `typ == access` (a refresh token is never accepted as an access token).
  2. Redis `GET auth:deny:jti:{jti}`. Set on logout with TTL = remaining lifetime (the "JTI in Redis" from the description).
  3. Redis `GET auth:user:{sub}`. A small hash `{revoked_before, status}` that Identity writes **synchronously** on block, delete, role change or password change, with TTL = access lifetime + 60 s. A token with `iat < revoked_before`, or with status blocked/deleted, gets `401`. Role changes therefore force a refresh, which re‑reads the role from the DB.
  - Cost: 1 Redis round trip (pipelined, < 1 ms locally). **If Redis is unavailable:** fail closed for write and admin endpoints and fail open for public reads. Documented as a risk.
- **Login protection:** Redis counters per (identifier, IP) (NFR‑038). Generic errors (NFR‑043).
- **RBAC:** roles `USER`, `ADMIN` (DR‑07). A role → permission map lives in `musicbox-common.auth` (`content:moderate`, `users:manage`, `users:list`). Endpoints declare required permissions. **Ownership** is checked by per‑resource policy functions in Core (owner, content owner for comment deletion, visibility). The permission matrix is the test oracle (NFR‑022).
- **Admin bootstrap:** an Identity CLI command (`python -m identity.cli bootstrap-admin`) reads env variables. It's run by the seed job (US‑040).

## Implementation note (2026-12-02)

The decision text above is kept as written. Where the code differs:

- **JWKS:** no start‑up fetch and no retry with backoff. Core and Notification fetch the document lazily on the first verified token per process, cache it for 1 h, and refetch for an unknown `kid` at most once per 10 s after a successful fetch. A failed fetch keeps old keys; without a matching key the request gets `401 token_invalid`.
- **Auth state writes:** Identity writes `auth:user:{sub}` on block, unblock and account deletion only. Password change writes nothing to Redis; it revokes the other refresh families in PostgreSQL, so other sessions keep their access tokens until expiry (≤ 15 min). NFR‑032 does not list password change. Role change is deferred (B‑26). The deny‑list check uses `EXISTS`.
- **Redis unavailable:** fail‑open is chosen by HTTP method. Core: `GET`/`HEAD`/`OPTIONS` continue, other methods `503`. Notification: `GET`/`HEAD` continue, `POST` `503`. Identity: every bearer‑checked endpoint `503`; login and registration throttles are skipped. This includes authenticated and admin reads in Core, unlike the "public reads" wording above (`architecture.md` §5).

Proposed improvements, not decided or implemented (author's direction, 2026-12-02; status of this ADR unchanged):

- Revoke the other sessions' access tokens immediately on password change.
- Fail closed for every request that needs a valid session, including authenticated and admin reads; keep public reads without authentication available.
- Limit retries after a failed JWKS fetch; today the 10‑second limit counts from the last successful fetch and does not bound a series of failures.

Evidence: `../documentation-reconciliation.md`.

## Consequences

- Satisfies NFR‑031…033 and the description. Asymmetric signing needs a JWKS fetch ~~at Core/Notification start‑up (retry with backoff; Compose health ordering)~~ in Core and Notification. *Correction 2026‑12‑03:* as implemented, the first bearer token verified in each process fetches it (no start‑up fetch, no backoff loop); keys are cached for 1 h. See the implementation notes above and `../documentation-reconciliation.md` §1 row 1.
- Redis becomes security‑relevant shared infrastructure (ADR‑0003).
