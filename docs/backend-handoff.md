# Backend handoff for frontend strategy and design

Updated 2026-11-26. M5 baseline: `feat/feed-notifications`, `45fd01c`; erasure/retention corrections: `de98e33` (Identity) and `799fb56` (Notification). This document distinguishes implemented backend scope from remaining evaluation and frontend work.

> **Status note (2026-12-01).** This is the backend handoff as written on 2026-11-26; it is kept as a historical record. Statements marked *Superseded* describe the frontend before B-32–B-37. Current frontend state: B-32 is on `main` (PR #5, `0fc9903`); B-33–B-37 were merged into `main` on 2026-12-01 (`948c298`); B-38 is on the unmerged branch `feat/frontend-admin-moderation`; the gateway image builds and serves the SPA at `/`; the generated clients are regenerated from the committed contracts and checked by `make contracts-check`. B-39 and M7 remain. Frontend evidence is listed in `documentation-audit.md` §2.
>
> *Update (2026-12-02, evening):* `feat/frontend-admin-moderation`, `test/demo-seed-e2e` and `docs/acceptance-prep` were merged into `main` with merge commits `8713d1d`, `4e4ab10` and `b4b2569`, followed by the documentation commit `31440ae`; `origin/main` pointed to `31440ae` when this note was written. GitHub Actions results for these commits were not checked. The sentence above about B‑38 on an unmerged branch is therefore superseded. Later code‑to‑document corrections: `documentation-reconciliation.md`.

## Implemented scope

| Area | Backend available |
|---|---|
| Identity | Register/login, rotating refresh cookies, logout, account/profile editing, password change, account deletion, local avatars, admin account list/block/unblock and audit log |
| Catalog | Search, album details/import by MBID, attribution, public popular albums; 278 recorded MusicBrainz albums / 110 artists, offline by default |
| Music log | Ratings and aggregates/rebuilds; album reviews and recent/popular lists; public/private diary, re-listens; profile counts and tabs |
| Social | Public profiles/follow lists, idempotent follows, posts, comments on reviews/posts, likes, content moderation/audit |
| Feeds | Authenticated home (followees plus self); public explore; keyset cursors and type filters; enriched activity items |
| Notifications | FOLLOW/LIKE/COMMENT, recipient isolation, actor projection enrichment, unread count, mark-one/all-read, moderation and deletion handling |
| Erasure/recovery | Permanent minimal deletion guards, retry-safe Core account cleanup and explicit retained-event replay; see ADR-0010 |

Deferred: artist pages, genre browsing, favourites, user search, replies, parent-content-owner comment deletion, role changes, audio streaming, chat, recommendations and cloud adapters. A nullable parent field or reserved event enum does not imply an implemented replies API. *Note (2026-12-02):* artist pages, user search and a new‑follower email are now in the target scope (planned, not implemented; `planned-features.md`). This handoff describes the state at its date. *Update (2026‑12‑04):* artist pages, user search and the email channel (off by default) are implemented; see `planned-features.md` §0.

## Frontend contract and permission rules

- Generate clients from `contracts/openapi/{identity,core,notification}.json`. Do not infer request bodies or parameter names from prose examples. Those contracts are implemented API shapes; `api-design.md` describes their purpose and permissions.
- All browser calls use the gateway `/api/v1` once. *Superseded (2026-12-01):* ~~Core and Notification generated clients in the current uncommitted frontend are stale and need regeneration during the frontend task; the frontend must be reviewed independently before committing it.~~ The clients were regenerated and the frontend was committed in reviewed increments (see the status note above).
- Guests can search/discover albums, read album/review/post pages, public profiles/lists, public diary, comments and explore. `/feed`, notifications, private diary and every write require the appropriate authenticated principal. Admin status never grants access to another user's private diary or inbox.
- Home feed is personalized; the public landing page should compose popular albums/explore and public content. Do not redirect public browsing to login. Discovery popularity uses rating count, then rating sum (equivalent to average when counts tie), then ID; unrated albums follow by release date and ID. Top-rated ranking and popular-comment sorting have not been added.
- Reviews belong to albums. Comments belong to reviews or posts, with oldest-first cursor lists. Likes are supported for posts/reviews/comments. Only a comment's author can delete it; moderators hide/restore content instead.
- Use `Authorization: Bearer ...`; retain the refresh token only in the HttpOnly cookie. Refresh/logout require `X-CSRF: 1`. Single-flight refresh must not replay a request into a different session or revive a logged-out user. Cross-tab behavior needs a real browser check, not only a mocked lock test.
- Avatar upload is `multipart/form-data`, not JSON. Use the actual generated contract plus a multipart mutation adapter where code generation cannot express the upload correctly.
- Handle RFC 9457 errors by stable `code`, not free-text matching. Hidden/private/deleted resource behavior follows the permission matrix and OpenAPI. Owner/admin moderation banners use `hidden` and `hidden_reason` where returned.
- Poll unread count every 60 seconds while visible; stop polling in a hidden tab. Opening an inbox item may mark it read using the recipient-only endpoint. Mark-all uses request start time so later arrivals stay unread.
- Projection updates are asynchronous. Use mutation responses for immediate own-state updates; poll/refetch boundedly for cross-service effects. Do not claim a measured 2-second p95 from a functional retry timeout.

*Superseded (2026-12-01):* ~~The frontend foundation is partial and uncommitted. Routing/screens, full store/provider wiring, gateway SPA serving, responsive/accessibility work and final integration belong to B-32–B-39. Evaluate existing frontend work before designing replacements.~~ Routing, store wiring, gateway SPA serving and the B-33–B-37 screens now exist; B-38 (admin UI) and B-39 (responsive/accessibility pass) remain.

## Local startup and recovery

```bash
cp .env.example .env
make up
make seed
make smoke
```

Use the local defaults only for a local demo. Preserve an existing `.env`; do not overwrite it when upgrading. *Superseded (2026-12-01):* ~~Default `/` currently serves an API landing page, not the finished React application.~~ On the frontend branch `/` serves the React SPA. Identity and catalog seed jobs are idempotent. No cloud account or live MusicBrainz contact is needed to use the recorded offline dataset.

After deploying the new Notification rules to existing data, first inspect the retained Core outbox with a cutoff strictly before that deployment:

```bash
docker compose exec core-api python manage.py replay_events --until 2026-11-26T00:00:00+00:00 --label m5-recovery
docker compose exec core-api python manage.py replay_events --until 2026-11-26T00:00:00+00:00 --label m5-recovery --apply
```

The timestamp above is an example, not a known deployment time. Choose the real cutoff. Review the dry-run count before applying. The command includes removal/restoration events as well as interactions; use ADR-0010's replay/retention caveats. Never replay merely to make a demo inbox look populated.

For an upgrade from expiring deletion markers, bootstrap Notification before accepting new traffic. Source rows already lost to TTL require a deliberate retained-event recovery; startup cannot recreate missing history. Identity migration `0002` irreversibly anonymizes old registration/profile payloads for deleted accounts without changing schema or deleting the deletion event.

## Validation provenance

The M5 handoff reported these results on an export of `45fd01c`: Core 654, Identity 134, Notification 112, migration checks and 130 gateway smoke checks passed. Common 131, lint/types/boundaries/contracts were run in a working tree with identical backend files. Feed coverage was reported as 100%, gated at 90%. Notification outage/recovery was exercised.

This follow-up passed 138 Identity tests and 114 Notification tests on real isolated datastores, plus Ruff/format checks and strict mypy for both changed services. The stack started with healthy long-running services, applied the Identity migration and seeded 278 albums / 110 artists; all 130 gateway smoke checks passed. Core/common suites were not rerun because their code is unchanged.

Fresh dependency-image builds failed downloading packages from `files.pythonhosted.org`. Validation therefore used the cached `mbm5snap` dependency/runtime images with read-only mounts of the exact updated Identity/Notification source, tests and migrations. This verifies the updated code and migration, not a successful fresh-image build or a separately exported follow-up snapshot. The committed backend files match those tested. A local test does not establish GitHub Actions status. GitHub CI passed at `fd2883b`; M5 and follow-up changes are not known to have run remotely. No push is part of this task.

## Remaining work and decisions

- M1 checkpoint: actual effort/capacity inputs are absent. AI-assisted development must not be cut to the old manual estimate solely to satisfy a guessed schedule.
- M7: full cross-service demo seed/D-1 generator, k6 LP-1/LP-2, feed and catalog latency, deletion/notification p95, browser E2E/accessibility, security/retention audit and clean-machine thesis validation remain. Catalog fixtures and functional smoke are not the full D-1/demo dataset.
- Historical rating/diary feed provenance is heuristic. Event replay requires retained outbox rows and creates unread notifications at replay time. Privacy retention beyond Identity profile outbox anonymization remains as described in ADR-0010.
- *Resolved (2026-12-01):* ~~Existing stale clients and mixed frontend CI/Makefile hunks must be reconciled in the frontend task, without disabling contract checks.~~ The clients were regenerated and contract checks remain enabled.
- Existing stopped `mbm4*`/`mbm5*` projects were reported by the previous task. This task does not remove their volumes or use broad Docker pruning. Test project `mbhandoff20261126` belongs only to this follow-up.
